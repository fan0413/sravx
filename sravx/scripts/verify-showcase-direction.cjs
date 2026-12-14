const {chromium}=require(process.env.SRAVX_BROWSER_MODULE||'E:/sravx_ai_assistant/release/browser/node_modules/playwright');
const assert=require('node:assert/strict');
const base=process.env.SRAVX_WEB_TEST_URL||'http://127.0.0.1:5187/';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-proxy-server','--host-resolver-rules=MAP sravxpet.com 42.192.115.210']});
 try{
 for(const width of [1440,390,320]){
  const page=await browser.newPage({viewport:{width,height:1050},hasTouch:width<600});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:60000});
  const viewport=page.locator('.showcase-viewport');await page.locator('.showcase-viewport.images-ready').waitFor({timeout:25000});await viewport.focus();
  const selected=()=>page.locator('.showcase-dot.selected').getAttribute('aria-label');
  const title=async name=>{await page.waitForFunction(n=>document.querySelector('.showcase-product-label strong')?.textContent===n,name);await page.waitForTimeout(1100);};
  await page.keyboard.press('Home');await title('银色直剪');
  if(width>600){
    const box=await viewport.boundingBox(),x=box.x+box.width*.5,y=box.y+box.height*.55;
    const item=page.locator('.showcase-item').nth(0);
    const before=await item.evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).m41);
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x-150,y,{steps:12});
    assert.ok(await item.evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).m41)<before);
    await page.mouse.up();await title('金色直剪');
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+150,y,{steps:12});await page.mouse.up();await title('银色直剪');
    await viewport.hover();await page.mouse.wheel(0,90);await title('金色直剪');await page.mouse.wheel(0,-90);await title('银色直剪');
    await page.keyboard.press('ArrowLeft');await title('蓝柄弯剪');await page.keyboard.press('ArrowRight');await title('银色直剪');
  }else{
    const cdp=await page.context().newCDPSession(page);
    async function swipe(right){
      const b=await viewport.boundingBox(),a=b.x+b.width*(right?.2:.8),z=b.x+b.width*(right?.8:.2),y=b.y+b.height*.5;
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:a,y}]});
      for(let i=1;i<=6;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:a+(z-a)*i/6,y}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }
    await swipe(false);await title('金色直剪');await swipe(true);await title('银色直剪');
    await swipe(true);await title('蓝柄弯剪');await swipe(false);await title('银色直剪');await cdp.detach();
  }
  assert.equal(await selected(),'银色直剪');assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(await page.locator('#sravx-ai-widget').count(),1);
  await page.close();console.log('DIRECTION_PASS',width);
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
