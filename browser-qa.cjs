// node browser-qa.cjs · 로컬 테스트용 Playwright
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 for(const width of [320,375,768,1280]){
 const page=await browser.newPage({viewport:{width,height:800},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+(process.env.BOARD_PORT||8864)+'/');
 page.setDefaultTimeout(4000);
 await page.waitForSelector('article');
 const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await fits();
 await page.keyboard.press('Tab');assert(await page.locator('.skip').evaluate(n=>n===document.activeElement));
 await page.keyboard.press('Enter');
 const first=page.locator('.detail').first();await first.focus();await page.keyboard.press('Enter');
 assert(await page.locator('#panel').isVisible());
 assert(await page.locator('#panel').evaluate(n=>n.scrollWidth===n.clientWidth));
 assert(await page.locator('#panel').innerText().then(t=>t.includes('첨부 공고문')));
 await page.keyboard.press('Escape');assert(await first.evaluate(n=>n===document.activeElement));
 if(width<=680)await page.selectOption('select','rolling');
 else await page.locator('nav button').filter({hasText:'상시 모집'}).click();
 await page.fill('input','사회적경제혁신타운');
 assert.equal(await page.locator('article').count(),1);
 await first.click();assert((await page.locator('#panel').innerText()).includes('상시 모집'));
 await page.keyboard.press('Escape');
 await page.fill('input','없는공간검색');
 await page.locator('button').filter({hasText:'전체 모집 공고 보기'}).click();
 await page.click('#origin');await fits();
 assert(await page.locator('#breakdown').isVisible());
 assert.equal(await page.evaluate(()=>document.getAnimations().length),0);
 assert.deepEqual(errors,[]);
 console.log(width,'ok');
 await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
