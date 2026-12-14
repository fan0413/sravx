const {chromium}=require('E:/sravx_ai_assistant/release/browser/node_modules/playwright'),assert=require('node:assert/strict');
const base=process.env.SRAVX_WEB_TEST_URL||'http://127.0.0.1:5187/';
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-proxy-server','--host-resolver-rules=MAP sravxpet.com 42.192.115.210']});try{
 for(const width of [1440,390]){
 const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const product={id:1,category_id:36,name:'模拟弯鱼骨商品',price:'1',stock:0,params:{目录系列:'pro',目录分类:'category-36'},specs:[{name:'模拟规格',price:1,stock:0}],images:[],detail_images:[]};
 await context.route('**/api/v1/catalog/**',route=>{assert.equal(route.request().method(),'GET');const u=new URL(route.request().url());let data=[];if(u.pathname.endsWith('/categories'))data=[{id:23,name:'Pro',is_show:1},{id:36,parent_id:23,name:'弯鱼骨',is_show:1}];else if(u.pathname.endsWith('/products/1'))data=product;else if(u.searchParams.get('categoryId')==='36')data=[product];return route.fulfill({json:{success:true,data}});});
 await page.goto(base+'#/pages/shop/index?series=pro&tool=category-36',{waitUntil:'domcontentloaded'});
 const card=page.locator('.h5-lineup-card').filter({hasText:'弯鱼骨'});await card.waitFor();assert.equal(await page.locator('.h5-lineup-card').count(),1);
 await card.locator('.h5-lineup-action').click();await page.waitForURL('**/#/pages/product-detail/index?id=1**');
 assert.deepEqual(errors,[]);await context.close();console.log('DYNAMIC_SHOP_PASS',width);
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
