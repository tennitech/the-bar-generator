/* Current editor inventory, random samples, exact link restoration and failure recovery. */
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const { compareSvgSamples } = require('./generateMarqueeAssets');
const engine = process.env.RPI_BROWSER || 'chromium';
const base = (process.env.RPI_SITE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
const sampleRequest = /\/generator\/index\.html\?launcherSamples=/;

async function inventory(page, route = '/') {
  await page.goto(base + route);
  await page.waitForFunction(() => document.querySelector('[data-bar-style]') && !PageEntrance.isActive());
  return page.evaluate(async () => {
    const stage = document.querySelector('[data-marquee-stage]');
    const byStyle = new Map(Array.from(stage.querySelectorAll('[data-bar-style]'), link =>
      [link.dataset.barStyle, { href: link.href, image: link.querySelector('img').src }]));
    const samples = await Promise.all(Array.from(byStyle, async ([value, entry]) =>
      ({ value, ...entry, svg: await fetch(entry.image).then(response => response.text()) })));
    return { samples, samplerCount: document.querySelectorAll('iframe').length,
      uniqueImages: new Set(Array.from(stage.querySelectorAll('img'), image => image.src)).size,
      ready: Array.from(stage.querySelectorAll('img')).every(image => image.complete && image.naturalWidth > 0) };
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
    assert.equal(first.samplerCount, 0);
    assert.deepEqual(rendererRequests, [], 'The launcher never downloads the live p5 renderer.');
    assert.equal(first.uniqueImages, published.length);
    assert.ok(first.samples.every(sample => sample.image.startsWith('blob:')));

    const editor = await browser.newPage({ reducedMotion: 'reduce' });
    await verifyLinks(editor, first.samples);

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
