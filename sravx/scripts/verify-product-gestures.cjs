const {chromium}=require('E:/sravx_ai_assistant/release/browser/node_modules/playwright'),assert=require('node:assert/strict');
const base=process.env.SRAVX_WEB_TEST_URL||'http://127.0.0.1:5187/';
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-proxy-server','--host-resolver-rules=MAP sravxpet.com 42.192.115.210']});try{
for(const width of [1440,390,320]){
 const context=await browser.newContext({viewport:{width,height:1000},hasTouch:width<600}),page=await context.newPage(),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('UI_ERROR',e.message)});
 const categories=[{id:23,name:'Pro',is_show:1},...['直剪','弯剪','牙剪','鱼骨剪','造型剪','弯鱼骨'].map((name,i)=>({id:24+i,parent_id:23,name,is_show:1}))];
 const products=Array.from({length:8},(_,i)=>({id:99001+i,category_id:24,name:'模拟商品'+i,price:10,stock:3,params:{目录系列:'pro',目录分类:'straight'},cover_image:'/sravx-icon-v2-180.png',images:['/sravx-icon-v2-180.png','/sravx-icon-v1-180.png'],specs:[{name:'模拟规格',price:10,stock:3}],detail_images:[]}));
 await context.route('**/api/v1/**',route=>{assert.equal(route.request().method(),'GET','No business writes');const u=new URL(route.request().url());let data=[];if(u.pathname.endsWith('/categories'))data=categories;else if(/\/products\/\d+$/.test(u.pathname))data=products[0];else if(u.searchParams.get('categoryId')==='24')data=products;return route.fulfill({json:{success:true,data}});});
 async function gesture(locator,dx,dy=0){
  await locator.scrollIntoViewIfNeeded();const b=await locator.boundingBox(),x=b.x+b.width*(dx<0?.8:.2),y=b.y+b.height*.45;
  if(width>600){await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:12});await page.mouse.up();}
  else {const cdp=await context.newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/8,y:y+dy*i/8}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}
 }
 await page.goto(base+'#/pages/shop/index?series=pro',{waitUntil:'domcontentloaded'});await page.locator('.h5-product-card').first().waitFor();
 for(const selector of ['.h5-series-scroll','.h5-lineup-scroll','.h5-product-scroll']){
  const list=page.locator(selector);assert.ok(await list.evaluate(el=>el.scrollWidth>el.clientWidth));
  await gesture(list,-Math.min(180,width*.4));await page.waitForTimeout(500);
  assert.ok(await list.evaluate(el=>el.scrollLeft>25),selector+' did not scroll');assert.ok(page.url().includes('/pages/shop/index?series=pro'),'drag clicked a product');
 }
 // A genuine click must still enter the product after drag suppression has finished.
 await page.locator('.h5-product-card').nth(1).click();await page.waitForURL('**/#/pages/product-detail/index?id=99002');
 await page.locator('.buy-image-stage.is-swipeable').waitFor();const stage=page.locator('.buy-image-stage');
 const counter=page.locator('.buy-gallery-position');assert.equal((await counter.innerText()).trim(),'1 / 2');
 await stage.evaluate(el=>{window.galleryEvents=[];for(const type of ['pointerdown','pointermove','pointerup','pointercancel','gotpointercapture','lostpointercapture'])el.addEventListener(type,e=>window.galleryEvents.push({type:e.type,x:e.clientX,y:e.clientY,primary:e.isPrimary,button:e.button}),true)});
 await gesture(stage,-Math.min(130,width*.35));await page.waitForTimeout(250);if((await counter.innerText()).trim()!=='2 / 2')console.error('TOUCH_TRACE',await page.evaluate(()=>window.galleryEvents));assert.equal((await counter.innerText()).trim(),'2 / 2');
 await gesture(stage,-Math.min(130,width*.35));assert.equal((await counter.innerText()).trim(),'2 / 2');
 await gesture(stage,Math.min(130,width*.35));assert.equal((await counter.innerText()).trim(),'1 / 2');
 await gesture(stage,12);assert.equal((await counter.innerText()).trim(),'1 / 2');
 await gesture(stage,8,-100);assert.equal((await counter.innerText()).trim(),'1 / 2');
 if(width>600){await stage.focus();await page.keyboard.press('ArrowRight');assert.equal((await counter.innerText()).trim(),'2 / 2');}
 assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await context.close();console.log('PRODUCT_GESTURES_PASS',width);
}
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
