/* Home first paint, individual bar reveal, slow loading and interrupted navigation. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium, webkit } = require('playwright');
const base = process.env.RPI_SITE_URL || 'http://127.0.0.1:8000';
const engine = process.env.RPI_BROWSER || 'chromium';
const evidence = process.env.RPI_ENTRANCE_EVIDENCE || '/tmp/home-entrance-evidence';
function observe() {
  Math.random = () => 0.37;
  window.__entrySamples = [];
  const start = performance.now();
  let recordedRevealStart = false;
  function sample(now) {
    const page = document.querySelector('[data-entrance-page="selector"]');
    if (page) {
      const opacity = Number(getComputedStyle(page).opacity);
      const mode = document.querySelector('[data-entrance-plane]')?.dataset.entryMode;
      let blankStart;
      if (!recordedRevealStart && mode === 'stagger' && opacity === 1) {
        recordedRevealStart = true;
        const bars = [...page.querySelectorAll('[data-entrance-bar]')];
        blankStart = bars.length > 0 && bars.every(bar => Number(getComputedStyle(bar).opacity) === 0);
      }
      window.__entrySamples.push({ time: now, opacity, blankStart,
        active: Boolean(window.PageEntrance?.isActive()), hold: Boolean(window.PageEntrance?.isHoldingArtwork()),
        mode,
        bars: [...document.querySelectorAll('[data-entrance-bar="active"]')].map(bar => Number(getComputedStyle(bar).opacity)),
        tracks: [...document.querySelectorAll('.marquee_track')].slice(0, 3).map(item => item.style.transform) });
    }
    if (now - start < 6000) requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
}
async function finished(page) {
  await page.waitForFunction(() => window.PageEntrance && !PageEntrance.isActive() && document.querySelector('[data-entrance-plane].is-entry-complete')
    && !document.querySelector('[data-samples-preparing]'));
}
async function verifyStagger(page) {
  await finished(page);
  const samples = await page.evaluate(() => window.__entrySamples);
  assert.equal(samples[0].opacity, 0, 'the pending gallery stays concealed while artwork settles');
  assert.equal(samples.find(s => s.blankStart !== undefined)?.blankStart, true,
    'every bar stays hidden when the gallery first begins its reveal');
  const revealed = samples.filter(s => {
    if (s.bars.length < 4) return false;
    const [first, second, third, fourth] = s.bars;
    return first > third && third > second && second >= fourth && second < 1;
  });
  assert.ok(revealed.length, 'nearby samples brighten in interleaved order');
  assert.ok(samples.some(s => s.hold && s.bars[0] > 0 && s.bars[0] < 1 && s.bars[2] > 0 && s.bars[1] === 0),
    'the first group is still fading as the next group begins and a later group remains hidden');
  assert.ok(revealed.every(s => s.active && s.hold && s.opacity === 1), 'lanes stay still as samples brighten');
  revealed.forEach(s => assert.deepEqual(s.tracks, revealed[0].tracks));
  const plane = page.locator('[data-entrance-plane]');
  assert.equal(await plane.getAttribute('data-entry-mode'), 'stagger');
  assert.equal(Number(await plane.getAttribute('data-entry-duration')), 1070);
  assert.equal(await plane.evaluate(e => getComputedStyle(e).maskImage), 'none');
  assert.equal(await plane.locator('[data-entrance-bar="active"]').count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.waitForFunction(initial => document.querySelector('.marquee_track').style.transform !== initial, revealed[0].tracks[0]);
  return { frames: revealed.length, firstReveal: revealed[0].time };
}
(async () => {
  await fs.mkdir(evidence, { recursive: true });
  const browser = await ({chromium, webkit}[engine]).launch({headless:true});
  const results = [];
  const errors = [];
  async function context(options = {}) {
    const ctx = await browser.newContext(options); await ctx.addInitScript(observe);
    ctx.on('page', page => page.on('pageerror', error => errors.push(error.message)));
    return ctx;
  }
  try {
    for (const width of [1440, 390]) {
      const ctx = await context({viewport:{width,height:width === 390 ? 844 : 900}}), page = await ctx.newPage();
      await page.goto(base, {waitUntil:'domcontentloaded'});
      const cold = await verifyStagger(page);
      await page.screenshot({path:path.join(evidence, `${engine}-${width}-complete.png`)});
      await page.reload({waitUntil:'domcontentloaded'}); const warm = await verifyStagger(page);
      await page.goto(base + '/generator/solid/');
      await page.locator('#brand-title').click();
      await finished(page);
      assert.equal(await page.locator('[data-entrance-plane]').getAttribute('data-entry-mode'), 'bypass');
      results.push({kind:'cold-and-cached',width,cold,warm}); await ctx.close();
    }
    const direct = await context();
    const directPage = await direct.newPage();
    await directPage.goto(base + '/generator/solid/');
    await directPage.locator('#brand-title').click();
    await finished(directPage);
    assert.equal(await directPage.locator('[data-entrance-plane]').getAttribute('data-entry-mode'), 'bypass');
    results.push({ kind: 'direct-generator-back-to-launcher' });
    await direct.close();

    const alternate = await context();
    const alternatePage = await alternate.newPage();
    await alternatePage.goto(base + '/marquee-ui.html', { waitUntil: 'domcontentloaded' });
    results.push({ kind: 'alternate-home', ...await verifyStagger(alternatePage) });
    await alternate.close();
    // Force the previously unanimated fallback and a harmless resize before load.
    const slow = await context({viewport:{width:1230,height:1470}});
    await slow.addInitScript(() => { document.startViewTransition = undefined; });
    await slow.route(/\/generator\/index\.html\?launcherSamples=/, async route => { await new Promise(r=>setTimeout(r,1000)); await route.continue(); });
    await slow.route('**/*.woff2', async route => { await new Promise(r=>setTimeout(r,1100)); await route.continue(); });
    const page = await slow.newPage(); await page.goto(base,{waitUntil:'domcontentloaded'});
    assert.equal(await page.locator('[data-entrance-page]').evaluate(e=>getComputedStyle(e).opacity),'0');
    assert.equal(await page.evaluate(()=>PageEntrance.isHoldingArtwork()),true);
    await page.setViewportSize({width:1231,height:1470});
    if (engine === 'chromium') {
      // Freeze group playback at the same clock time for a reproducible still.
      await page.waitForFunction(() => document.querySelector('[data-entrance-bar="active"]')?.getAnimations().length > 0);
      await page.evaluate(() => {
        for (const bar of document.querySelectorAll('[data-entrance-bar="active"]')) {
          for (const animation of bar.getAnimations()) {
            animation.pause();
            animation.currentTime = 475;
          }
        }
      });
      await page.screenshot({path:path.join(evidence,`${engine}-mid-reveal.png`)});
      await page.evaluate(() => {
        for (const bar of document.querySelectorAll('[data-entrance-bar="active"]')) {
          for (const animation of bar.getAnimations()) animation.play();
        }
      });
    }
    results.push({kind:'delayed-fonts-assets-no-native-resize',...await verifyStagger(page)});
    await slow.close();
    // A never-resolving decode must not hide Browse/identity forever. Its image
    // remains a graceful fallback; no optional animation is required to navigate.
    const stalled = await context();
    await stalled.addInitScript(()=>{ HTMLImageElement.prototype.decode = () => new Promise(()=>{}); });
    const stalledPage=await stalled.newPage(); await stalledPage.goto(base,{waitUntil:'domcontentloaded'});
    const bounded=await verifyStagger(stalledPage); assert.ok(bounded.firstReveal<3500);
    assert.equal(await stalledPage.locator('.marquee_skip-link').count(),1);
    results.push({kind:'bounded-unresolved-decode',...bounded}); await stalled.close();
    for (const mode of ['reduced','interaction','live-reduced','history']) {
      const ctx=await context({reducedMotion:mode==='reduced'?'reduce':'no-preference'});
      if(['interaction','live-reduced','history'].includes(mode)) await ctx.route(/\/generator\/index\.html\?launcherSamples=/,async route=>{await new Promise(r=>setTimeout(r,700));await route.continue();});
      const page=await ctx.newPage(); await page.goto(base,{waitUntil:'domcontentloaded'});
      if(mode==='interaction') await page.keyboard.press(engine === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab');
      if(mode==='live-reduced') await page.emulateMedia({reducedMotion:'reduce'});
      if(mode==='history') await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
      await finished(page);
      assert.equal(await page.locator('[data-entrance-page]').evaluate(e=>getComputedStyle(e).opacity),'1');
      if(mode==='interaction') assert.equal(await page.locator('.marquee_skip-link').evaluate(e=>e===document.activeElement),true);
      if (mode === 'reduced') {
        const samples = await page.evaluate(() => window.__entrySamples);
        assert.ok(samples.every(s => s.opacity === 1 && s.bars.length === 0));
        assert.equal(await page.locator('html').getAttribute('data-marquee-motion-paused'), 'true');
      }
      await page.waitForTimeout(900); assert.equal(await page.evaluate(()=>PageEntrance.isActive()),false);
      results.push({kind:mode,visible:true,noReplay:true}); await ctx.close();
    }
    // Native keyboard navigation and real history still reveal the destination.
    const nav=await context(), native=await nav.newPage();
    await native.goto(base,{waitUntil:'domcontentloaded'}); await native.locator('.marquee_skip-link').focus();
    await Promise.all([native.waitForURL('**/generator/solid/'),native.keyboard.press('Enter')]);
    await native.locator('#p5-container canvas[data-preview-ready]').waitFor();
    await native.waitForFunction(()=>!PageEntrance.isActive());
    await native.goBack(); await native.locator('[data-marquee-stage]').waitFor(); await finished(native);
    await native.goForward(); await native.locator('#p5-container canvas[data-preview-ready]').waitFor(); await native.waitForFunction(()=>!PageEntrance.isActive());
    results.push({kind:'native-keyboard-history',visible:true}); await nav.close();
    // Shared utility retains the generator's original print path and fallback.
    for(const supported of [true,false]) {
      const ctx=await context();
      if(!supported) await ctx.addInitScript(()=>{document.startViewTransition=undefined;});
      const page=await ctx.newPage(); await page.goto(base+'/generator/solid/',{waitUntil:'domcontentloaded'});
      await page.locator('#p5-container.is-entry-complete').waitFor(); await page.waitForFunction(()=>!PageEntrance.isActive());
      const mode=await page.locator('#p5-container').getAttribute('data-entry-mode');
      assert.ok(supported ? ['ascii', 'native', 'fallback'].includes(mode) : ['ascii', 'fallback'].includes(mode));
      assert.equal(await page.locator('.app-header').evaluate(e=>getComputedStyle(e).opacity),'1');
      results.push({kind:'generator-preserved',mode}); await ctx.close();
    }
    assert.deepEqual(errors,[]);
    await fs.writeFile(path.join(evidence,`${engine}-results.json`),JSON.stringify({results,errors},null,2));
    console.log(`${engine}: ${results.length} Home entrance cases passed. Evidence: ${evidence}`);
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
