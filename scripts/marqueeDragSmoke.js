/* Real-HTTP native pointer, click, keyboard and reduced-motion regressions. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium, webkit } = require('playwright');
const base = (process.env.RPI_SITE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
const engine = process.env.RPI_BROWSER || 'chromium';
const evidence = process.env.RPI_MARQUEE_EVIDENCE || '/tmp/marquee-drag-evidence';
// Wait for painted generator artwork after native navigation.
async function generatorReady(page) {
  await page.waitForFunction(() => document.querySelector('#p5-container canvas')?.dataset.previewReady === 'true');
}
async function ready(page) {
  await page.waitForFunction(() => document.images.length > 0
    && [...document.images].every(image => image.complete && image.naturalWidth > 0)
    && !window.PageEntrance?.isActive()
    && !document.querySelector('[data-samples-preparing]'));
  await page.evaluate(() => document.fonts.ready);
}
async function target(page, direction = null) {
  const point = await page.evaluate(direction => {
    document.querySelector('#drag-test')?.removeAttribute('id');
    for (let y = 70; y < Math.min(innerHeight - 200, 400); y += 12) {
      for (let x = 80; x < Math.min(innerWidth - 220, 600); x += 20) {
        const a = document.elementFromPoint(x, y)?.closest('.bar_asset_wrap');
        const row = a?.closest('.marquee_row');
        if (!a || a.closest('.is-measure') || (direction && !row.classList.contains(direction))) continue;
        const image = a.querySelector('img');
        const bounds = image.getBoundingClientRect();
        const margin = (bounds.height - Math.min(bounds.height, bounds.width * image.naturalHeight / image.naturalWidth)) / 2;
        if (y <= bounds.top + margin || y >= bounds.bottom - margin) continue;
        if (![-12, 12].every(dx => [-6, 6].every(dy => document.elementFromPoint(x + dx, y + dy)?.closest('.bar_asset_wrap') === a))) continue;
        a.id = 'drag-test';
        return { x, y, href: a.href };
      }
    }
  }, direction);
  assert.ok(point, 'reachable interior point');
  return point;
}
const position = page => page.locator('#drag-test').evaluate(a => a.getBoundingClientRect().left);
async function move(page, point, distance, steps = 8) {
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(point.x + distance * i / steps, point.y);
    await page.waitForTimeout(15);
  }
}
async function afterFrames(page, count = 8) {
  await page.evaluate(count => new Promise(resolve => {
    let frames = 0;
    const next = () => ++frames >= count ? resolve() : requestAnimationFrame(next);
    requestAnimationFrame(next);
  }), count);
}
async function atRest(page) {
  const before = await position(page); await page.waitForTimeout(180);
  assert.equal(await position(page), before, 'held or hovered lane is exactly still');
}
(async () => {
  const browser = await ({ chromium, webkit }[engine]).launch({ headless: true });
  const results = [], errors = [];
  await fs.mkdir(evidence, { recursive: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(`${message.text()} at ${page.url()}`); });
    await page.addInitScript(() => { Math.random = () => 0.37; });
    await page.goto(base); await ready(page);
    await page.evaluate(() => document.addEventListener('pointerup', () => {
      const a = document.querySelector('#drag-test');
      window.dragRelease = { x: a.getBoundingClientRect().left,
        dragging: a.closest('.marquee_row').classList.contains('is-dragging') };
    }, true));
    for (const direction of ['is-forward', 'is-backward']) {
      await page.mouse.move(1400, 880);
      const point = await target(page, direction);
      await page.mouse.move(point.x, point.y); await atRest(page);
      const label = page.getByRole('dialog').locator('.marquee_details-label');
      await label.waitFor();
      await page.evaluate(() => document.fonts.ready);
      const widths = await label.evaluate(element => {
        const title = element.querySelector('.marquee_details-title');
        const arrow = element.querySelector('[aria-hidden="true"]');
        const gap = parseFloat(getComputedStyle(element).columnGap);
        return {
          text: title.scrollWidth,
          available: title.clientWidth,
          required: title.scrollWidth + arrow.getBoundingClientRect().width + gap,
          bar: element.closest('.marquee_details').clientWidth
        };
      });
      if (widths.required <= widths.bar) assert.ok(widths.text <= widths.available, JSON.stringify(widths));
      const before = await position(page);
      await page.mouse.down(); await move(page, point, 160);
      await page.mouse.up();
      const released = await page.evaluate(() => window.dragRelease);
      assert.ok(Math.abs(released.x - before - 160) < 1, `drag follows the lane by 160px, got ${released.x - before}px`);
      assert.equal(released.dragging, true);
      assert.equal(page.url(), `${base}/`, 'a drag never navigates');
      const release = await position(page);
      // Normal release jitter must not kill a deliberate flick.
      await page.mouse.move(point.x + 160 + 5, point.y + 2);
      await afterFrames(page);
      assert.deepEqual(errors, [], 'no runtime errors during a throw');
      const coast = await position(page);
      assert.ok(coast - release > 4, `release has positive momentum: ${coast - release}`);
      await page.waitForTimeout(1150);
      const settled = await position(page);
      assert.ok(settled - release < 700, 'fling distance is bounded to less than two tiles');
      // Input-driver cadence varies on shared runners. The unit tests bound
      // the physical glide for known velocities; this native flow proves a
      // throw survives jitter, continues in its direction and remains bounded.
      assert.ok(settled >= coast, `glide continues rather than snapping back: ${settled - release}`);
      // The pointer might now be in a gutter: move onto the lane to stop autoplay.
      const hovered = await target(page, direction); await page.mouse.move(hovered.x, hovered.y);
      await atRest(page);
      await page.screenshot({ path: path.join(evidence, `${engine}-${direction}-hover.png`), scale: 'css' });
      results.push({ direction, drag: 160, coast: coast - release, totalCoast: settled - release });
    }
    // Changing motion preferences does not forget the stationary hover target.
    await page.emulateMedia({ reducedMotion: 'reduce' }); await atRest(page);
    await page.emulateMedia({ reducedMotion: 'no-preference' }); await atRest(page);
    // Resume deliberately without moving the pointer off its stationary bar.
    await page.keyboard.press('Space');
    await atRest(page);
    // Re-grabbing moving content cancels its existing throw immediately.
    let point = await target(page); await page.mouse.move(point.x, point.y);
    await page.mouse.down(); await move(page, point, 120); await page.mouse.up();
    await page.waitForTimeout(60);
    point = await target(page); await page.mouse.move(point.x, point.y); await page.mouse.down();
    await atRest(page);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    assert.equal(await page.locator('.is-pressed,.is-dragging').count(), 0, 'window interruption clears drag');
    await page.mouse.up();
    assert.equal(page.url(), `${base}/`);
    results.push({ repeatedDragAndBlur: 'passed' });

    // Resize and lost capture must not leave a lane in the grabbing state.
    point = await target(page); await page.mouse.move(point.x, point.y); await page.mouse.down();
    await move(page, point, 40);
    await page.setViewportSize({ width: 1300, height: 860 });
    await page.waitForFunction(() => !document.querySelector('.is-pressed,.is-dragging'), null, { timeout: 3000 });
    assert.equal(await page.locator('.is-pressed,.is-dragging').count(), 0);
    await page.mouse.up();
    point = await target(page); await page.mouse.move(point.x, point.y); await page.mouse.down(); await move(page, point, 40);
    await page.locator('#drag-test').evaluate(a => a.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 1, pointerType: 'mouse' })));
    assert.equal(await page.locator('.is-pressed,.is-dragging').count(), 0);
    await page.mouse.up();
    results.push({ resizeAndCancel: 'passed' });

    await page.emulateMedia({ reducedMotion: 'reduce' });
    point = await target(page);
    await page.mouse.move(point.x, point.y);
    await page.getByRole('dialog').waitFor();
    const swipeStart = await position(page);
    await page.mouse.wheel(0, 35);
    await afterFrames(page, 2);
    assert.equal(await position(page), swipeStart, 'vertical wheel motion leaves a hovered lane still');
    assert.equal(await page.locator('#marquee-details[data-hover-preview]:popover-open').count(), 1);
    const nextTile = await page.locator('#drag-test').evaluate((asset, x) => {
      const tiles = [...asset.closest('.marquee_row').querySelectorAll('.marquee_item:not(.is-measure) .bar_asset_wrap')];
      return tiles.map(link => {
        const bounds = link.getBoundingClientRect();
        return { href: link.href, center: bounds.left + bounds.width / 2 };
      }).find(tile => tile.href !== asset.href && tile.center > x + 80 && tile.center < innerWidth - 20);
    }, point.x);
    assert.ok(nextTile, 'another sample is reachable to the right of the hovered tile');
    await page.evaluate(() => {
      document.addEventListener('wheel', () => {
        window.wheelLabelHidden = !document.querySelector('#marquee-details:popover-open');
      }, { once: true });
    });
    await page.mouse.wheel(40, 4);
    await page.waitForFunction(start => Math.abs(document.querySelector('#drag-test').getBoundingClientRect().left - start + 40) < 1, swipeStart);
    assert.equal(await page.evaluate(() => window.wheelLabelHidden), true);
    await page.mouse.wheel(-25, 0);
    await page.waitForFunction(start => Math.abs(document.querySelector('#drag-test').getBoundingClientRect().left - start + 15) < 1, swipeStart);
    await page.mouse.wheel(Math.round(nextTile.center - point.x - 15), 0);
    const settledLink = page.locator('#marquee-details:popover-open [data-marquee-details-link]');
    await page.waitForFunction(({ point, href }) => {
      const hit = document.elementFromPoint(point.x, point.y)?.closest('.bar_asset_wrap');
      const link = document.querySelector('#marquee-details:popover-open [data-marquee-details-link]');
      return hit?.href === href && link?.href === href;
    }, { point, href: nextTile.href });
    assert.equal(await settledLink.evaluate(link => link.href), nextTile.href);
    assert.equal(page.url(), `${base}/`, 'a wheel swipe never navigates');
    results.push({ horizontalWheel: 'moves the lane and restores the title for the settled tile' });

    point = await target(page); await page.mouse.move(point.x, point.y); await page.mouse.down();
    const reducedBefore = await position(page); await move(page, point, -70); await page.mouse.up();
    assert.ok(Math.abs(await position(page) - reducedBefore + 70) < 1);
    await atRest(page); assert.equal(page.url(), `${base}/`);
    await page.waitForFunction(({ x, y, href }) => {
      const hit = document.elementFromPoint(x - 70, y)?.closest('.bar_asset_wrap');
      const link = document.querySelector('#marquee-details:popover-open [data-marquee-details-link]');
      return hit?.href === href && link?.href === href;
    }, point);
    results.push({ reducedMotion: 'direct drag restores the label without coasting' });

    // The same native target owns the highlight and label outside the artwork.
    point = await target(page);
    const padding = await page.locator('#drag-test').evaluate((asset, x) => {
      const img = asset.firstElementChild;
      const bounds = img.getBoundingClientRect();
      const barHeight = Math.min(bounds.height, bounds.width * img.naturalHeight / img.naturalWidth);
      const top = bounds.top + (bounds.height - barHeight) / 2;
      return [top - 5, top + barHeight + 5].find(y => document.elementFromPoint(x, y)?.closest('.bar_asset_wrap') === asset);
    }, point.x);
    assert.ok(padding, 'artwork has a reachable padded hitbox');
    await page.mouse.move(point.x, padding);
    const hoverDetails = await page.locator('#drag-test').evaluate((asset, {x, y}) => {
      const panel = document.querySelector('#marquee-details');
      return {
        highlighted: asset.classList.contains('is-hovered'),
        labelOpen: panel.matches(':popover-open'),
        label: panel.querySelector('#marquee-details-title').textContent,
        expected: asset.dataset.barLabel,
        stillHitsBar: document.elementFromPoint(x, y)?.closest('.bar_asset_wrap') === asset
      };
    }, {x: point.x, y: padding});
    assert.ok(hoverDetails.highlighted && hoverDetails.labelOpen && hoverDetails.stillHitsBar);
    assert.equal(hoverDetails.label, hoverDetails.expected);
    results.push({ paddedHitboxAndLabel: 'passed' });

    // Hover reveals the same configured sample that the native bar click opens.
    point = await target(page); await page.mouse.move(point.x, point.y);
    const details = page.getByRole('dialog');
    const generatorLink = details.getByRole('link');
    await generatorLink.waitFor();
    assert.equal(await generatorLink.evaluate(link => link.href), point.href);
    assert.match(await generatorLink.evaluate(link => getComputedStyle(link).fontFamily), /RPIGeistMono/);
    assert.equal(await generatorLink.locator('[aria-hidden="true"]').textContent(), '→');
    await page.mouse.down();
    await page.mouse.move(point.x + 2, point.y + 1); await page.mouse.up();
    await page.waitForURL(point.href); await generatorReady(page);
    assert.equal(page.url(), point.href);
    await page.goBack(); await ready(page);
    await page.keyboard.press(engine === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.className), 'marquee_skip-link');
    await page.keyboard.press('Enter'); await page.waitForURL(/\/generator\/solid\/$/); await generatorReady(page);
    await page.goBack(); await ready(page); await page.goForward(); await page.waitForURL(/\/generator\/solid\/$/); await generatorReady(page);
    results.push({ nativeClickKeyboardAndHistory: 'passed' });
    await page.goBack(); await ready(page);
    await page.locator('[data-marquee-stage]').focus();
    await page.keyboard.press('ArrowRight');
    const accessibleBar = await page.evaluate(() => document.activeElement.dataset.barLabel);
    assert.ok(accessibleBar);
    await page.keyboard.press('Enter');
    await details.waitFor();
    assert.equal(await details.getAttribute('aria-labelledby'), 'marquee-details-title');
    assert.equal(await details.locator('#marquee-details-title').textContent(), accessibleBar);
    await page.keyboard.press('Escape');
    await details.waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => document.activeElement.dataset.barLabel), accessibleBar);
    await page.close();

    const touch = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    touch.on('pageerror', error => errors.push(error.message));
    touch.on('console', message => { if (message.type() === 'error') errors.push(`${message.text()} at ${touch.url()}`); });
    await touch.addInitScript(() => { Math.random = () => 0.37; });
    await touch.goto(base); await ready(touch);
    const touchPoint = await target(touch);
    assert.equal(await touch.locator('#drag-test').evaluate(a => getComputedStyle(a).touchAction), 'pan-y pinch-zoom');
    assert.equal(await touch.locator('#drag-test').evaluate(a => a.draggable), false);
    if (engine === 'chromium') {
      const cdp = await touch.context().newCDPSession(touch);
      const start = await position(touch);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: touchPoint.x, y: touchPoint.y, id: 1 }] });
      for (let i = 1; i <= 8; i++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: touchPoint.x + 90 * i / 8, y: touchPoint.y, id: 1 }] });
        await touch.waitForTimeout(15);
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      assert.ok(Math.abs(await position(touch) - start - 90) < 2, 'native touch drags along lane');
      assert.equal(touch.url(), `${base}/`); await atRest(touch);
      const vertical = await target(touch), verticalBefore = await position(touch);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: vertical.x, y: vertical.y, id: 1 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: vertical.x, y: vertical.y + 90, id: 1 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      assert.equal(await position(touch), verticalBefore);
      assert.equal(await touch.locator('.is-pressed,.is-dragging').count(), 0);
      results.push({ nativeTouchDragAndVerticalCancel: 'passed' });
      // A real touch flick also coasts when motion is enabled, then pauses
      // immediately when the OS preference changes during that throw.
      await touch.emulateMedia({ reducedMotion: 'no-preference' });
      await touch.keyboard.press('Space');
      const flick = await target(touch);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: flick.x, y: flick.y, id: 1 }] });
      for (let i = 1; i <= 8; i++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: flick.x + 110 * i / 8, y: flick.y, id: 1 }] });
        await touch.waitForTimeout(15);
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      const releasedTouch = await position(touch); await afterFrames(touch);
      const touchCoast = await position(touch) - releasedTouch;
      assert.ok(touchCoast > 15 && touchCoast < 700, `native touch flick coasts: ${touchCoast}`);
      await touch.emulateMedia({ reducedMotion: 'reduce' }); await atRest(touch);
      results.push({ nativeTouchFlick: touchCoast, reducedDuringFlick: 'stopped' });
    }
    const tap = await target(touch);
    console.log(`Checking touch sample ${tap.href}`);
    await touch.touchscreen.tap(tap.x, tap.y);
    await touch.waitForURL(tap.href); await generatorReady(touch);
    results.push({ nativeTouchTap: 'passed', physicalTouchPinch: 'not tested' });
    assert.deepEqual(errors, []);
    await fs.writeFile(path.join(evidence, `${engine}-results.json`), JSON.stringify({ engine, results, errors }, null, 2));
    console.log(JSON.stringify({ engine, results, errors }, null, 2));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
