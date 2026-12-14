const {chromium}=require('E:/sravx_ai_assistant/release/browser/node_modules/playwright'),assert=require('node:assert/strict');
const base=process.env.SRAVX_ADMIN_TEST_URL||'http://127.0.0.1:5186/';
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-proxy-server','--host-resolver-rules=MAP admin.sravxpet.com 42.192.115.210']});try{
 const context=await browser.newContext();await context.addInitScript(()=>sessionStorage.setItem('sravx.target.admin.session','fixture-only'));
 const key='catalog/products/local-fixture/cover.png';let label='弯鱼骨';let saves=[];
 let product={id:1,name:'模拟工具',short_name:'模拟工具',desc:'仅浏览器测试',category_id:36,price:'1',stock:0,cover_image:key,images:[key],detail_images:[],is_on_sale:0,params:{目录系列:'pro',目录分类:'category-36',核心材质:'模拟',手柄材质:'模拟',尺寸:'模拟','重量(g)':'1',质保周期:'模拟'},specs:[{name:'模拟规格',price:1,stock:0,shipping_type:'normal',ship_deadline_days:2,shipping_promise:'模拟'}]};
 await context.route('**/api/v1/**',async route=>{
  const req=route.request(),p=new URL(req.url()).pathname;let data={list:[],total:0};
  if(p.endsWith('/categories'))data={list:[{id:23,name:'Pro',is_show:1,sort_order:0},{id:36,name:label,parent_id:23,is_show:1,sort_order:1}]};
  else if(p.endsWith('/products/1')&&req.method()==='GET')data=product;
  else if(p.endsWith('/products/1')&&req.method()==='PUT'){const body=req.postDataJSON();saves.push(body);product={...product,params:body.params,category_id:body.categoryId};data={id:1};}
  else if(p.endsWith('/temporary-urls'))data={urls:{[key]:'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg"/%3E'}};
  else assert.equal(req.method(),'GET','Unexpected mutation');
  await route.fulfill({json:{success:true,data}});
 });
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'#/product/create',{waitUntil:'domcontentloaded'});
 const selects=page.locator('.classification-fields .el-select');
 await selects.first().click();await page.getByRole('option',{name:'Pro',exact:true}).click();
 await selects.nth(1).click();await page.getByRole('option',{name:label,exact:true}).click();assert.match(await selects.nth(2).innerText(),/Pro \/ 弯鱼骨/);
 await page.goto(base+'#/product/edit/1',{waitUntil:'domcontentloaded'});await page.getByPlaceholder('请输入商品名称',{exact:true}).waitFor();
 await page.getByRole('button',{name:'更新',exact:true}).click();await page.getByRole('button',{name:'确认更新',exact:true}).click();
 await page.waitForFunction(()=>location.hash==='#/product/list');assert.equal(saves.length,1);assert.equal(saves[0].categoryId,36);assert.equal(saves[0].params.目录分类,'category-36');
 label='弯鱼骨剪';await page.goto(base+'#/product/edit/1',{waitUntil:'domcontentloaded'});await page.locator('.classification-fields').getByText(label,{exact:true}).first().waitFor();
 assert.deepEqual(errors,[]);console.log('DYNAMIC_ADMIN_PASS create options, matching category, mocked save, renamed category reload; no real writes');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
