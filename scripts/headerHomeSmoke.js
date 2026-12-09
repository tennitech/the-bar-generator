/* Focused launcher navigation, footer discovery, keyboard and compact-layout checks. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium, webkit } = require('playwright');
const base = process.env.RPI_SITE_URL || 'http://127.0.0.1:8138';
const engine = process.env.RPI_BROWSER || 'chromium';
const evidence = process.env.RPI_HEADER_EVIDENCE || '/tmp/bar-header-home-evidence';
(async () => {
 const browser = await {chromium,webkit}[engine].launch({headless:true});
 const results=[];
 await fs.mkdir(evidence,{recursive:true});
 try {
  for (const [width,theme] of [[320,'black'],[375,'black'],[390,'lunar'],[844,'black'],[1440,'black'],[1440,'white'],[1440,'lunar']]) {
   const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<900,reducedMotion:'reduce'});
   const errors=[]; page.on('pageerror',e=>errors.push(e.message));
   const route=`${base}/generator/${theme==='lunar'?'lunar':'solid'}/?colorMode=${theme}`;
   await page.goto(route);
   await page.locator('#p5-container canvas[data-preview-ready="true"]').waitFor();
   await page.evaluate(()=>{ noLoop(); return document.fonts.ready; });
   const measure=await page.locator('#brand-title').evaluate(el=>{
    const rect=el.getBoundingClientRect(), actions=document.querySelector('.header-actions').getBoundingClientRect(), css=getComputedStyle(el);
    return {tag:el.tagName,href:el.href,weight:css.fontWeight,size:parseFloat(css.fontSize),color:css.color,background:css.backgroundColor,border:css.borderTopWidth,underline:css.textDecorationLine,height:rect.height,separation:actions.y >= rect.bottom || actions.x-rect.right>=8,overflow:document.documentElement.scrollWidth>innerWidth,icon:!!el.querySelector('svg'),loaded:document.fonts.check('400 14px RPIGeist')};
   });
   assert.equal(await page.getByRole('link',{name:'Back to launcher'}).count(),1);assert.equal(await page.locator('.app-header #header-logo-preview,.app-header .brand_title-text').count(),0);
   assert.equal(measure.tag,'A');assert.equal(measure.href,`${base}/`);assert.equal(measure.weight,'400');assert.equal(measure.size,14);assert.equal(measure.background,'rgba(0, 0, 0, 0)');assert.equal(measure.border,'0px');assert.equal(measure.loaded,true);assert.equal(measure.underline,'none');assert.equal(measure.icon,false);assert.equal(measure.overflow,false);assert.ok(measure.height>=44 && measure.separation,JSON.stringify(measure));
   const underline = async selector => page.locator(selector).evaluate(element => getComputedStyle(element).textDecorationLine);
   const label = '.header_launcher-label';
   const arrow = '.header_launcher-arrow';
   const launcher = page.locator('#brand-title');
   await launcher.focus();
   assert.equal(await launcher.evaluate(element => getComputedStyle(element).outlineStyle), 'solid');
   assert.equal(await underline(label), 'none');
   await launcher.blur();
   await launcher.hover();
   assert.equal(await underline('#brand-title'), 'none');
   assert.equal(await underline(arrow), 'none');
   assert.equal(await underline(label), 'none');
   const darkSurface = theme === 'white' || theme === 'lunar';
   const hoverColor = width >= 900 && darkSurface ? 'rgb(255, 255, 255)' : measure.color;
   if (darkSurface) assert.equal(measure.color, 'rgb(185, 204, 216)');
   assert.equal(await launcher.evaluate(element => getComputedStyle(element).color), hoverColor);
   if (width < 900) assert.equal(await page.locator(label).isVisible(), false);
   await page.screenshot({path:`${evidence}/${engine}-${width}-${theme}.png`,scale:'css'});
   if(width<900) await page.locator('#mobile-menu-toggle').click();
   const trigger=page.locator('#ascii-intro-trigger'), more=page.locator('#sidebar-more-toggle');
   assert.equal(await trigger.isVisible(),false);
   assert.equal(await trigger.textContent(),'Why not...');
   await more.scrollIntoViewIfNeeded();
   await page.locator('#report-problem-btn').focus(); await page.keyboard.press('Tab');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'sidebar-more-toggle');
   assert.ok((await more.boundingBox()).height>=44);
   await more.focus(); await page.keyboard.press('Enter');
   await trigger.waitFor({state:'visible'});
   const menu=await page.locator('.sidebar_more-panel').boundingBox(), summary=await more.boundingBox();
   assert.ok(menu.x>=0 && menu.x+menu.width<=width && menu.y+menu.height<summary.y,JSON.stringify({menu,summary}));
   await trigger.focus(); assert.equal(await page.evaluate(()=>document.activeElement.id),'ascii-intro-trigger');
   await page.keyboard.press('Escape'); assert.equal(await trigger.isVisible(),false);
   assert.equal(await page.evaluate(()=>document.activeElement.id),'sidebar-more-toggle');
   if(width<900) assert.equal(await page.locator('#mobile-controls-close').isVisible(),true);
   await more.click(); await page.locator('.app-header').click({position:{x:Math.floor(width/2),y:8}});
   assert.equal(await trigger.isVisible(),false);
   if (!(await more.isVisible())) await page.locator('#mobile-menu-toggle').click();
   await more.click(); await page.screenshot({path:`${evidence}/${engine}-${width}-${theme}-dropdown.png`,scale:'css'});
   await more.click();
   for(const key of ['Enter','Space']) {
    await more.focus(); await page.keyboard.press(key); await trigger.waitFor({state:'visible'});
    await trigger.focus(); await page.keyboard.press(key);
    await page.locator('.logo_animation_static-artwork > svg').waitFor();
    await page.keyboard.press('Escape');await page.locator('#logo-animation-overlay').waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>document.activeElement.id),'sidebar-more-toggle');
    assert.equal(await trigger.isVisible(),false);
    assert.equal(await trigger.getAttribute('aria-expanded'),'false');
   }
   if(width<900) {
    await more.tap(); await trigger.tap();
    await page.locator('.logo_animation_static-artwork > svg').waitFor();
    await page.locator('#logo-animation-close').tap();
    await page.locator('#logo-animation-overlay').waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>document.activeElement.id),'sidebar-more-toggle');
    assert.equal(await trigger.isVisible(),false);
    await page.locator('#mobile-controls-close').click();
   }
   await page.locator('#brand-title').click();await page.waitForURL(`${base}/`);
   await page.goBack();await page.locator('#p5-container canvas[data-preview-ready="true"]').waitFor();
   assert.ok(page.url().includes('/generator/'));
   await page.evaluate(()=>document.activeElement.blur());await page.keyboard.type('rpi1824');
   await page.locator('.logo_animation_static-artwork > svg').waitFor();await page.keyboard.press('Escape');
   await page.locator('#logo-animation-overlay').waitFor({state:'hidden'});
   assert.deepEqual(errors,[]);results.push({width,theme,...measure});await page.close();
  }
  await fs.writeFile(`${evidence}/${engine}-results.json`,JSON.stringify(results,null,2));
  console.log(`${engine}: ${results.length} layout/theme cases with dropdown dismissal, repeated keyboard intro, Home and Back passed.`);
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
