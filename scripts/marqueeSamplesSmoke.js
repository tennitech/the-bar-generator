/* Current editor inventory, random samples, exact link restoration and failure recovery. */
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const { compareSvgSamples } = require('./generateMarqueeAssets');
const engine = process.env.RPI_BROWSER || 'chromium';
const base = (process.env.RPI_SITE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
const sampleRequest = /\/generator\/index\.html\?launcherSamples=/;

async function inventory(page, route = '/') {
  await page.goto(base + route);
  await page.waitForFunction(() => document.querySelector('[data-bar-style]') && !PageEntrance.isActive()
    && !document.querySelector('[data-samples-preparing]'));
  return page.evaluate(async () => {
    const stage = document.querySelector('[data-marquee-stage]');
    const links = Array.from(stage.querySelectorAll('[data-entrance-bar]'));
    const visible = links.filter(link => {
      const { left, top, right, bottom } = link.getBoundingClientRect();
      return left < innerWidth && right > 0 && top < innerHeight && bottom > 0;
    });
    const sampler = document.querySelector('iframe');
    const byStyle = new Map(links.map(link => [link.dataset.barStyle, { href: link.href, image: link.querySelector('img').src }]));
    const samples = await Promise.all(Array.from(byStyle, async ([value, entry]) =>
      ({ value, ...entry, svg: await fetch(entry.image).then(response => response.text()) })));
    const configurable = visible.filter(link => {
      const editor = sampler.contentWindow;
      const style = link.dataset.barStyle;
      const option = Array.from(editor.document.getElementById('style-select').options).find(option => option.value === style);
      return editor.ParameterControls.supportsActions(style) && !option.hasAttribute('data-launcher-fixed');
    });
    const visibleImages = configurable.map(link => link.querySelector('img').src);
    const pixels = await Promise.all(visibleImages.map(image => fetch(image).then(response => response.text())));
    return { samples, samplerCount: document.querySelectorAll('iframe').length,
      visibleImages, distinctVisibleArtwork: new Set(pixels).size,
      ready: visible.every(link => link.firstElementChild.complete && link.firstElementChild.naturalWidth > 0) };
  });
}

async function verifyLinks(editor, samples) {
  for (const sample of samples) {
    const { href, value, svg } = sample;
    assert.equal(new URL(href).pathname.split('/').at(-2), value);
    assert.match(new URL(href).hash, /^#bar=/);
    assert.match(svg, /viewBox="0 0 250 18"/);
    await editor.goto(href);
    await editor.waitForFunction(value => window.barShareController
      && document.getElementById('style-select').value === value, value);
    const actual = await editor.evaluate(async value => {
      if (value === 'waveform') await window.waveformScopeController.ready();
      if (value === 'lunar') await loadExternalScriptOnce('js/utils/lunarBarAsset.js?v=20261103-save-removal');
      return buildCurrentBarOnlySVG();
    }, value);
    try {
      compareSvgSamples(svg, actual);
    } catch (error) {
      throw new Error(`${value}: artwork differs after opening the sample`, { cause: error });
    }
  }
}

async function verifyScrolling(page) {
  await page.goto(base + '/');
  await page.waitForFunction(() => document.querySelector('[data-entrance-plane].is-entry-complete'));
  await page.waitForTimeout(1100);
  const speeds = await page.evaluate(() => new Promise(resolve => {
    const tracks = Array.from(document.querySelectorAll('.marquee_track')).slice(0, 10);
    const position = () => tracks.map(track => new DOMMatrixReadOnly(track.style.transform).m41);
    const totals = tracks.map(() => 0);
    requestAnimationFrame(start => {
      let previous = position(), previousTime = start, elapsed = 0;
      function sample(now) {
        const current = position();
        current.forEach((value, index) => {
          const offset = value - previous[index];
          // Skip a lane's wraparound jump, which does not represent scroll.
          if (Math.abs(offset) < 100) totals[index] += offset;
        });
        elapsed += Math.min(40, now - previousTime);
        previous = current;
        previousTime = now;
        if (now - start < 1000) requestAnimationFrame(sample);
        else resolve(totals.map(distance => distance * 1000 / elapsed));
      }
      requestAnimationFrame(sample);
    });
  }));
  assert.equal(speeds.length, 10);
  speeds.forEach((speed, index) => assert.equal(Math.sign(speed), index % 2 === 0 ? -1 : 1));
  const magnitudes = speeds.map(Math.abs).sort((a, b) => a - b);
  [2.4, 4, 5.6, 8, 9.6, 12, 13.6, 16, 17.6, 20].forEach((expected, index) =>
    assert.ok(Math.abs(magnitudes[index] - expected) < 0.7, `Expected ${expected}px/s, got ${magnitudes[index]}`));
  return magnitudes;
}

async function verifyIncomingTiles(page) {
  await page.waitForTimeout(650);
  const result = await page.evaluate(async () => {
    const rows = Array.from(document.querySelectorAll('.marquee_row'));
    const isVisible = link => {
      const box = link.getBoundingClientRect();
      return box.right > 0 && box.left < innerWidth;
    };
    // Consecutive one-column wheel movements exercise recycling while
    // preserving the same visible anchors across each coordinate rebase.
    const row = rows[Math.floor(rows.length / 2)];
    const items = () => Array.from(row.querySelectorAll('[data-entrance-bar]'));
    const artworkByStyle = new Map();
    const linksSeen = new Set();
    let fresh = 0;
    let stable = 0;
    let changedWhileVisible = 0;
    let incomingSample;
    async function record(link, countNew) {
      if (linksSeen.has(link.href)) return;
      linksSeen.add(link.href);
      const style = link.dataset.barStyle;
      const previous = artworkByStyle.get(style) || new Set();
      const svg = await fetch(link.firstElementChild.src).then(response => response.text());
      if (countNew && previous.size && !previous.has(svg)) {
        fresh++;
        incomingSample ||= { value: style, href: link.href, svg };
      }
      previous.add(svg);
      artworkByStyle.set(style, previous);
    }
    for (const link of items().filter(isVisible)) await record(link, false);
    const slotWidth = row.querySelector('.marquee_item').offsetWidth;
    for (const direction of [1, 1, 1, 1, 1, 1, 1, 1, 1, -1, -1, -1]) {
      const visibleBefore = new Map(items().filter(isVisible)
        .map(link => [link, { href: link.href, src: link.firstElementChild.src }]));
      row.dispatchEvent(new WheelEvent('wheel', { deltaX: direction * slotWidth,
        bubbles: true, cancelable: true }));
      await new Promise(resolve => setTimeout(resolve, 350));
      for (const link of items().filter(isVisible)) {
        const old = visibleBefore.get(link);
        if (old) {
          if (old.href === link.href && old.src === link.firstElementChild.src) stable++;
          else changedWhileVisible++;
        }
        await record(link, true);
      }
    }
    return { fresh, stable, changedWhileVisible, count: items().length, incomingSample };
  });
  const { incomingSample, ...counts } = result;
  assert.ok(counts.fresh >= 2, JSON.stringify(counts));
  assert.ok(counts.stable >= 20, JSON.stringify(counts));
  assert.equal(counts.changedWhileVisible, 0, JSON.stringify(counts));
  assert.ok(counts.count <= 10, 'recycled lanes keep a bounded tile count');
  return incomingSample;
}

async function main() {
  const browser = await { chromium, webkit }[engine].launch();
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
    const rendererRequests = [];
    page.on('request', request => {
      if (request.url().includes('/third_party/p5/')) rendererRequests.push(request.url());
    });
    const expected = await page.request.get(base + '/generator/index.html').then(response => response.text());
    const first = await inventory(page);
    const published = await page.evaluate(html => {
      const shell = new DOMParser().parseFromString(html, 'text/html');
      return MarqueeSamples.getLauncherOptions(shell.querySelector('#style-select').options, GeneratorRoutes.ROUTABLE_STYLE_VALUES).map(option => option.value);
    }, expected);
    assert.deepEqual(first.samples.map(sample => sample.value).sort(), published.sort());
    assert.ok(first.ready);
    assert.equal(first.samplerCount, 1);
    assert.deepEqual(rendererRequests, [], 'The launcher never downloads the live p5 renderer.');
    assert.equal(new Set(first.visibleImages).size, first.visibleImages.length,
      'each visible configurable tile has a separately captured image');
    assert.ok(first.distinctVisibleArtwork > published.length,
      'visible artwork varies beyond one sample per style');
    assert.ok(first.samples.every(sample => sample.image.startsWith('blob:')));

    const editor = await browser.newPage({ reducedMotion: 'reduce' });
    await verifyLinks(editor, first.samples);
    const incomingSample = await verifyIncomingTiles(page);
    await verifyLinks(editor, [incomingSample]);

    const second = await inventory(page, '/marquee-ui.html');
    const previousByStyle = new Map(first.samples.map(sample => [sample.value, sample.svg]));
    const changed = second.samples.filter(sample => sample.svg !== previousByStyle.get(sample.value));
    assert.ok(changed.length >= 3, 'fresh captures change artwork across several designs');

    // Verify real discovery with only the editor selector changed.
    const modified = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
    await modified.route(sampleRequest, async route => {
      const response = await route.fetch();
      const html = (await response.text())
        .replace('<option value="ruler">Ruler</option>', '')
        .replace('<option value="truss">Truss</option>', '')
        .replace('<option value="ticker">Ticker</option>', '<option value="ticker">Ticker</option><option value="truss">Truss</option>');
      await route.fulfill({ response, body: html });
    });
    const revised = await inventory(modified);
    assert.ok(revised.samples.some(sample => sample.value === 'truss'));
    assert.ok(!revised.samples.some(sample => sample.value === 'ruler'));

    const moving = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const speeds = await verifyScrolling(moving);

    const failure = await browser.newPage();
    await failure.route(sampleRequest, route => route.abort());
    await failure.goto(base);
    const fallback = failure.locator('[data-marquee-error]');
    await fallback.waitFor();
    assert.ok(await fallback.getByRole('link', { name: 'Open the generator' }).isVisible());
    assert.equal(await failure.locator('iframe').count(), 0);
    console.log(`${engine}: ${published.length} current designs and exact links checked, ${changed.length} rerandomized; selector changes and recovery passed.
      Measured scroll: ${speeds[0].toFixed(1)}–${speeds.at(-1).toFixed(1)} CSS px/s.`);
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
