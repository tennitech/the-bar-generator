// Verify settings precede actions and all controls are exposed at real browser widths.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium, webkit } = require('playwright');
const engine = process.env.RPI_BROWSER || 'chromium';
const base = process.env.RPI_SITE_URL || 'http://127.0.0.1:8000';
const evidence = process.env.RPI_EVIDENCE_DIR;

(async () => {
  const browser = await ({ chromium, webkit }[engine]).launch();
  try {
    if (evidence) await fs.mkdir(evidence, { recursive: true });
    for (const [width, height, theme] of [[320, 568, 'black'], [390, 844, 'gray-on-red'],
      [900, 850, 'white'], [901, 850, 'white'], [844, 390, 'black'], [1440, 900, 'white-on-red']]) {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(`${base}/generator/ticker/?colorMode=${theme}`);
      await page.waitForFunction(() => window.logoExportUI && typeof captureLogoExportSnapshot === 'function');
      await page.locator('#save-button').click();
      const menu = page.locator('#save-menu');
      const actions = () => menu.locator('.save-option:visible .option-label').allTextContents();
      assert.equal(await menu.locator('details').count(), 0);
      const sizeRows = await menu.locator('.export_size-option').evaluateAll(rows => rows.map(row => {
        const range = document.createRange();
        range.selectNodeContents(row.querySelector('.export_choice-text'));
        return {
          width: row.offsetWidth,
          top: row.offsetTop,
          lines: range.getClientRects().length,
          padding: Number.parseFloat(getComputedStyle(row).paddingInlineStart)
        };
      }));
      assert(sizeRows.every((row, index) => row.lines === 1 && row.padding >= 12
        && row.width === sizeRows[0].width && (index === 0 || row.top > sizeRows[index - 1].top)));

      const fit = async () => {
        const box = await menu.boundingBox();
        assert(box.x >= 0 && box.x + box.width <= width + 1);
        assert(box.y >= 0 && box.y + box.height <= height + 1);
        assert(await menu.evaluate(el => el.scrollWidth <= el.clientWidth));
      };
      assert.deepEqual(await actions(), ['Download PNG', 'Copy PNG', 'Download SVG', 'Copy SVG', 'Download JPG', 'Download GIF', 'Download all (ZIP)']);
      assert.equal(await menu.getByText('Dimensions include clear space.', { exact: true }).count(), 0);
      await fit();
      const contrast = await menu.evaluate(menu => {
        const luminance = color => color.match(/[\d.]+/g).slice(0, 3).map(Number)
          .map(byte => { const channel = byte / 255; return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4; })
          .reduce((total, channel, index) => total + channel * [.2126, .7152, .0722][index], 0);
        const ratio = (text, surface) => {
          const values = [luminance(getComputedStyle(text).color), luminance(getComputedStyle(surface).backgroundColor)];
          return (Math.max(...values) + .05) / (Math.min(...values) + .05);
        };
        return [
          ratio(menu.querySelector('#export-dimensions'), menu),
          ratio(menu.querySelector('legend'), menu),
          ...['#save-png', '#copy-png', '#save-all'].map(selector => {
            const button = menu.querySelector(selector);
            return ratio(button.querySelector('.option-label'), button);
          })
        ];
      });
      assert(contrast.every(ratio => ratio >= 4.5), JSON.stringify(contrast));
      if (evidence) await menu.screenshot({ path: `${evidence}/${engine}-${width}-default.png` });
      const look = locator => locator.evaluate(node => {
        const { backgroundColor, borderColor, color, boxShadow } = getComputedStyle(node);
        return { backgroundColor, borderColor, color, boxShadow };
      });
      const choice = await look(menu.locator('.export_choice:has(input:checked)').first());
      const unselected = await look(menu.locator('.export_choice:not(:has(input:checked))').first());
      assert.notEqual(choice.backgroundColor, unselected.backgroundColor);
      assert.notEqual(choice.boxShadow, 'none');
      const png = page.locator('#save-png');
      const copy = page.locator('#copy-png');
      const idle = await look(png);
      for (const action of [copy, page.locator('#save-svg')]) assert.deepEqual(await look(action), idle);
      if (width >= 900) {
        const menuSurface = (await look(menu)).backgroundColor;
        for (const action of [png, copy]) {
          await action.hover();
          await action.evaluate(async node => { await Promise.allSettled(node.getAnimations().map(animation => animation.finished)); });
          const hovered = await look(action);
          assert.equal(hovered.backgroundColor, idle.color);
          assert.equal(hovered.color, menuSurface);
        }
        await page.mouse.move(2, height - 2);
      }

      assert(await menu.evaluate(element => {
        const controls = ['#export-composition-logo', '#export-background-transparent', '#export-size-large', '#save-png']
          .map(selector => element.querySelector(selector));
        return controls.slice(1).every((control, index) => controls[index].compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING);
      }));
      if (engine === 'chromium') {
        await page.locator('#export-composition-logo').focus();
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'export-background-transparent');
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'export-size-large');
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'save-png');
      }
      assert(await page.locator('#save-jpg').isDisabled());
      assert.equal(await page.locator('#save-jpg').evaluate(button => getComputedStyle(button).borderTopStyle), 'dashed');
      await page.locator('#export-include-background').check();
      await page.locator('#export-size-medium').check();
      assert.equal(await page.locator('#export-dimensions').textContent(), 'PNG / JPG / GIF · 2314 × 1677 px');
      assert(await page.locator('#save-jpg').isEnabled());
      assert(await page.locator('#save-loop-gif').isEnabled());
      await fit();
      if (evidence) await menu.screenshot({ path: `${evidence}/${engine}-${width}-themed.png` });
      if (width === 390 || width === 1440) {
        const waiting = page.waitForEvent('download');
        await page.locator('#save-png').click();
        const download = await waiting;
        const png = await fs.readFile(await download.path());
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [2314, 1677]);
        assert.match(download.suggestedFilename(), /bg-d6001c|bg-ffffff/);
        await page.waitForFunction(() => !logoExportUI.isBusy());
        assert.equal(await page.locator('#export-message').textContent(), 'PNG download requested.');
      }
      if (width === 1440) {
        const waiting = page.waitForEvent('download');
        await page.locator('#save-jpg').click();
        const download = await waiting;
        const jpg = await fs.readFile(await download.path());
        assert.deepEqual([...jpg.subarray(0, 3)], [255, 216, 255]);
        assert.match(download.suggestedFilename(), /bg-d6001c-2314x1677\.jpg$/);
        await page.waitForFunction(() => !logoExportUI.isBusy());
        await page.locator('#export-composition-bar').check();
        assert.equal(await page.locator('#export-dimensions').textContent(), 'PNG / JPG / GIF · 2314 × 829 px');
        const barWaiting = page.waitForEvent('download');
        await page.locator('#save-png').click();
        const bar = await fs.readFile(await (await barWaiting).path());
        assert.deepEqual([bar.readUInt32BE(16), bar.readUInt32BE(20)], [2314, 829]);
        await page.waitForFunction(() => !logoExportUI.isBusy());
        const vectorWaiting = page.waitForEvent('download');
        await page.locator('#save-svg').click();
        const vector = await fs.readFile(await (await vectorWaiting).path(), 'utf8');
        assert.match(vector, /viewBox="-55\.74425 76\.74425 361\.4885 129\.4885"/);
        await page.waitForFunction(() => !logoExportUI.isBusy());
        await page.locator('#export-size-standard').check();
        const bundle = page.getByRole('button', { name: 'Download all (ZIP): PNG, SVG, JPG, GIF' });
        await bundle.focus();
        const bundleWaiting = page.waitForEvent('download');
        await page.keyboard.press('Enter');
        const archive = await bundleWaiting;
        assert.match(archive.suggestedFilename(), /bar-only.*bg-d6001c-1446x518\.zip$/);
        const bytes = await fs.readFile(await archive.path());
        assert.equal(bytes.readUInt32LE(0), 0x04034b50);
        assert.equal(bytes.readUInt32LE(bytes.length - 22), 0x06054b50);
        assert.equal(bytes.readUInt16LE(bytes.length - 12), 4);
        assert.equal(await page.locator('#export-message').textContent(), 'ZIP download requested.');
      }
      await page.keyboard.press('Escape');
      assert.equal(await menu.isVisible(), false);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'save-button');
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log(`PASS ${engine}: settings-first flow, visible controls, contrast, disabled recovery, keyboard, PNG and ZIP downloads and six viewport bounds`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
