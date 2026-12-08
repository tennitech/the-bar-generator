/* Full-screen Home coverage, keyboard motion stopping, reduced motion and persistence. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium, webkit } = require('playwright');
const base = (process.env.RPI_SITE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
const engine = process.env.RPI_BROWSER || 'chromium';
const evidence = process.env.RPI_MARQUEE_EVIDENCE || '/tmp/marquee-controls-evidence';
const { MARQUEE_MOTION_STORAGE_KEY: key } = require('../js/marqueeUi');
async function ready(page) {
  await page.waitForFunction(() => document.images.length > 100
    && [...document.images].every(image => image.complete && image.naturalWidth)
    && !window.PageEntrance?.isActive());
  await page.evaluate(() => document.fonts.ready);
}
async function assertFullViewport(page, width, height) {
  const coverage = await page.evaluate(() => {
    const field = document.querySelector('[data-marquee-stage]').getBoundingClientRect();
    const xPoints = [1, innerWidth / 4, innerWidth / 2, innerWidth * 3 / 4, innerWidth - 2];
    const yPoints = [1, innerHeight / 4, innerHeight / 2, innerHeight * 3 / 4, innerHeight - 2];
    return {
      bounds: [field.x, field.y, field.width, field.height],
      horizontal: [...document.querySelectorAll('.marquee_row')].every(row => getComputedStyle(row).transform === 'none'),
      covered: xPoints.every(x => yPoints.every(y =>
        document.elementFromPoint(x, y)?.closest('.marquee_item:not(.is-measure) .bar_asset_wrap'))),
      overflow: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight
    };
  });
  assert.deepEqual(coverage, { bounds: [0, 0, width, height], horizontal: true, covered: true, overflow: false });
}

const rows = page => page.locator('.marquee_track').evaluateAll(nodes => nodes.map(n => n.style.transform));
async function frozen(page) {
  const before = await rows(page); await page.waitForTimeout(220);
  assert.deepEqual(await rows(page), before);
}
async function running(page) {
  const before = await rows(page);
  await page.waitForFunction(before => [...document.querySelectorAll('.marquee_track')]
    .some((node, i) => node.style.transform !== before[i]), before);
}
const paused = page => page.evaluate(() => document.documentElement.dataset.marqueeMotionPaused === 'true');
(async () => {
  const browser = await ({ chromium, webkit }[engine]).launch({ headless:true,
    ...(process.env.RPI_BROWSER_EXECUTABLE ? {executablePath:process.env.RPI_BROWSER_EXECUTABLE} : {}) });
  const results = [], errors = [];
  await fs.mkdir(evidence, {recursive:true});
  try {
    for (const route of ['/', '/marquee-ui.html']) for (const [width,height] of [[1440,900],[390,844],[320,568],[844,390]]) {
      const context = await browser.newContext({viewport:{width,height},reducedMotion:'no-preference'});
      await context.addInitScript(() => localStorage.setItem('rpi-marquee-motion', 'paused'));
      const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
      await page.goto(base + route); await ready(page); await running(page);
      assert.equal(await page.locator('#marquee-motion-toggle,.hero_controls,.hero_title,.hero_brand,.hero_credit,.startup_prompt').count(),0);
      await assertFullViewport(page, width, height);
      // WebKit on macOS uses Option+Tab to include links in keyboard navigation.
      await page.keyboard.press(engine === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab');
      assert.equal(await page.evaluate(() => document.activeElement.className),'marquee_skip-link');
      await page.keyboard.press('Space'); assert.equal(await paused(page),true); await frozen(page);
      assert.match(await page.locator('#marquee-motion-description').textContent(),/paused.*Space to resume/);
      await page.reload(); await ready(page); await frozen(page);
      assert.equal(await paused(page),true);
      assert.notEqual(await page.locator('[data-entrance-plane]').getAttribute('data-entry-mode'), 'bypass');
      assert.equal(await page.locator('.marquee_stage').getAttribute('data-focus-fade'), 'continuous');
      assert.equal(await page.locator('.bar_asset_wrap').first().evaluate(e => getComputedStyle(e).transitionDuration), '0s');
      await page.keyboard.press('Space'); await running(page);
      await page.emulateMedia({reducedMotion:'reduce'}); await frozen(page);
      await page.keyboard.press('Space'); await frozen(page);
      assert.equal(await paused(page),true,'shortcut cannot override reduced motion');
      await page.emulateMedia({reducedMotion:'no-preference'}); await frozen(page);
      await page.keyboard.press('Space'); await running(page);
      assert.equal(await page.evaluate(key => localStorage.getItem(key),key),'running');
      await page.screenshot({path:path.join(evidence,`${engine}-${route === '/' ? 'home' : 'mirror'}-${width}.png`)});
      await page.locator('.marquee_skip-link').focus(); await page.keyboard.press('Enter');
      await page.waitForURL(`${base}/generator/solid/`);
      results.push({route,width,height,fullViewport:true,keyboardPauseResume:true,reducedMotion:true,persistence:true});
      await context.close();
    }
    const resized = await browser.newPage({ reducedMotion: 'reduce' });
    await resized.goto(base);
    await ready(resized);
    for (const [width, height] of [[1280, 1280], [2560, 1080], [3840, 2160], [320, 568]]) {
      await resized.setViewportSize({ width, height });
      await resized.waitForFunction(height => document.querySelector('[data-marquee-stage]').offsetHeight === height, height);
      await assertFullViewport(resized, width, height);
      results.push({ width, height, resizedFullViewport: true });
    }
    await resized.close();
    for(const blocked of ['getter','read','write']) {
      const page=await browser.newPage(); page.on('pageerror',error=>errors.push(error.message));
      await page.addInitScript(blocked=>{
        if(blocked==='getter') Object.defineProperty(window,'localStorage',{configurable:true,get(){throw new DOMException('Blocked','SecurityError');}});
        else Storage.prototype[blocked==='read'?'getItem':'setItem']=function(){throw new DOMException('Blocked','SecurityError');};
      },blocked);
      await page.goto(base); await ready(page); await running(page);
      await page.keyboard.press('Space'); await frozen(page);
      await page.keyboard.press('Space'); await running(page);
      results.push({blockedStorage:blocked}); await page.close();
    }
    assert.deepEqual(errors,[]);
    const result={engine,passed:true,results,errors,evidence};
    await fs.writeFile(path.join(evidence,`${engine}-results.json`),JSON.stringify(result,null,2));
    console.log(JSON.stringify(result));
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
