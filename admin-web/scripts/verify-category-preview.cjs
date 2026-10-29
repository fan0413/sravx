const {chromium}=require(process.env.SRAVX_BROWSER_MODULE||'playwright');
const assert=require('node:assert/strict');
const base=process.env.SRAVX_ADMIN_TEST_URL||'http://127.0.0.1:5186/';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.SRAVX_BROWSER_EXECUTABLE});
 try{
  const ctx=await browser.newContext({viewport:{width:1440,height:1100}});
  await ctx.addInitScript(()=>sessionStorage.setItem('sravx.target.admin.session','fixture-only'));
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
  const cats=[{id:17,name:'Basic',parent_id:null},{id:18,name:'直剪',parent_id:17},{id:23,name:'Pro',parent_id:null},{id:24,name:'直剪',parent_id:23},{id:35,name:'配件',parent_id:null}].map(x=>({...x,is_show:1,sort_order:0,is_nav:1}));
  const products=[{id:1,name:'测试Basic直剪',category_id:18,series:'basic',tool_group:'straight',price:'99999.00',display_price:'99999.00',is_on_sale:1},{id:2,name:'测试Pro直剪',category_id:24,series:'pro',tool_group:'straight',price:'99999.00',is_on_sale:1}];
  let writes=0,fail=false;
  await ctx.route('**/api/v1/**',r=>{
   if(r.request().method()!=='GET'){writes++;return r.abort();}
   const p=new URL(r.request().url()).pathname;
   if(p.includes('/catalog/products')&&fail)return r.fulfill({status:503,json:{success:false,error:{message:'模拟商品加载失败'}}});
   return r.fulfill({json:{success:true,data:p.includes('/catalog/products')?products:p.includes('/categories')?{list:cats,total:cats.length}:{id:1}}});
  });
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'#/category/list?view=web');
  const main=page.locator('.category-context');
  await main.getByText('测试Basic直剪',{exact:true}).waitFor();
  await main.locator('.mock-series').getByRole('button',{name:'Pro',exact:true}).click();
  assert.equal(await main.locator('.mock-product').count(),1);
  assert.match(await main.locator('.mock-products').innerText(),/测试Pro直剪/);
  await main.locator('.mock-product').click();await main.getByText('仅模拟展示，不能下单',{exact:false}).waitFor();
  await page.locator('.category-tree-panel').getByText('直剪',{exact:true}).first().click();
  assert.match(await main.locator('.mock-products').innerText(),/测试Basic直剪/);
  await main.getByRole('button',{name:'编辑共用分类'}).click();
  const dialog=page.getByRole('dialog');await dialog.getByText('未保存草稿',{exact:true}).waitFor();
  const state=dialog.locator('.el-form-item').filter({hasText:'显示状态'}).locator('.el-switch');
  await state.click();await dialog.getByText('该分类暂无可展示商品',{exact:true}).waitFor();
  assert.equal(await main.locator('.mock-product').count(),1);
  await dialog.getByRole('button',{name:'取消',exact:true}).click();
  await dialog.waitFor({state:'hidden'});assert.equal(writes,0);
  await main.locator('.el-radio-button').filter({hasText:'小程序模拟预览'}).click();
  await main.locator('.preview-viewport.miniprogram').waitFor();
  assert.equal(await main.locator('.mock-product').count(),1);
  fail=true;await page.getByRole('button',{name:'刷新商品数据'}).click();
  await main.getByText('模拟商品加载失败',{exact:true}).waitFor();
  fail=false;await main.getByRole('button',{name:'重试商品预览'}).click();await main.locator('.mock-product').waitFor();
  await page.setViewportSize({width:760,height:1000});
  if(process.env.SRAVX_PREVIEW_SCREENSHOT)await page.screenshot({path:process.env.SRAVX_PREVIEW_SCREENSHOT,fullPage:true});
  assert.deepEqual(errors,[]);assert.equal(writes,0);
  console.log('PASS series/tool filtering, product inspection, draft hide/cancel isolation, two layouts, error retry, narrow layout; zero business writes');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
