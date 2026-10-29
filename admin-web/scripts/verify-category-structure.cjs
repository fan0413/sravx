// Synthetic API only: no production accounts, requests or database writes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.SRAVX_BROWSER_MODULE || 'playwright');
const base = process.env.SRAVX_ADMIN_TEST_URL || 'http://127.0.0.1:5186/';
const rows = [
  {id:17,name:'Basic',parent_id:null}, {id:23,name:'Pro',parent_id:null}, {id:29,name:'Master',parent_id:null}, {id:35,name:'配件',parent_id:null},
  {id:18,name:'直剪',parent_id:17},{id:19,name:'弯剪',parent_id:17},{id:24,name:'直剪',parent_id:23},{id:30,name:'直剪',parent_id:29}
].map((row,index)=>({...row,sort_order:index,is_show:1,is_nav:1,product_count:0}));
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.SRAVX_BROWSER_EXECUTABLE});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:1000}});
  await context.addInitScript(()=>sessionStorage.setItem('sravx.target.admin.session','local-fixture-only'));
  await context.route('**/*',route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
  let fail=false; const writes=[];
  await context.route('**/api/v1/**',route=>{
    const req=route.request(),url=new URL(req.url());let data={id:1};
    if(url.pathname.includes('/catalog/products')) data=[];
    else if(url.pathname.includes('/categories')){
      if(fail)return route.fulfill({status:503,json:{success:false,error:{message:'模拟加载失败'}}});
      if(req.method()==='GET'){
        const term=url.searchParams.get('keyword')||'';
        const list=rows.filter(x=>x.name.includes(term));data={list,total:list.length};
      }else {writes.push({method:req.method(),path:url.pathname,body:req.postDataJSON()});data={id:18};}
    }
    return route.fulfill({json:{success:true,data}});
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'#/category/list');
  await page.locator('.category-tree-panel').getByText('Basic',{exact:true}).waitFor();
  const tools=page.locator('.category-tree-panel').getByText('直剪',{exact:true});
  assert.equal(await tools.count(),3);
  await tools.nth(1).click();
  await page.getByRole('heading',{name:'Pro / 直剪',exact:true}).waitFor();
  assert.equal(await page.locator('.el-table__body-wrapper tbody tr').count(),1);
  await page.locator('.category-context .el-radio-button').filter({hasText:'网页模拟预览'}).click();
  await page.locator('.category-context .preview-viewport.web').waitFor();
  await page.locator('.category-context .el-radio-button').filter({hasText:'小程序模拟预览'}).click();
  await page.locator('.category-context .preview-viewport.miniprogram').waitFor();
  await page.getByRole('button',{name:'编辑共用分类',exact:true}).click();
  await page.getByRole('dialog').getByText('编辑共用分类 · Pro / 直剪',{exact:true}).waitFor();
  await page.getByRole('dialog').getByRole('button',{name:'取消',exact:true}).click();
  await page.getByPlaceholder('分类名称 / 描述').fill('直剪');
  await page.getByRole('button',{name:'查询',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.table-footer')?.textContent.includes('查询共 3'));
  assert.equal(await page.locator('.category-tree-panel').getByText('Basic',{exact:true}).count(),1);
  await page.getByRole('button',{name:'重置',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.table-footer')?.textContent.includes('查询共 8'));
  await page.locator('.category-tree-panel').getByText('直剪',{exact:true}).first().click();
  await page.getByRole('button',{name:'编辑共用分类',exact:true}).click();
  await page.getByRole('dialog').getByPlaceholder('请输入分类描述').fill('本地测试描述');
  await page.getByRole('dialog').getByRole('button',{name:'保存',exact:true}).click();
  await page.getByRole('dialog').waitFor({state:'hidden'});
  assert.equal(writes.length,1);assert.equal(writes[0].body.parentId,17);
  assert.equal(writes[0].body.name,'直剪');assert.equal(writes[0].body.description,'本地测试描述');
  await page.goto(base+'#/channel/web');
  await page.getByRole('button',{name:'查看网页分类位置'}).click();
  await page.locator('.preview-viewport.web').waitFor();
  await page.reload();await page.locator('.preview-viewport.web').waitFor();
  await page.goto(base+'#/channel/miniprogram');
  await page.getByRole('button',{name:'查看小程序分类位置'}).click();
  await page.locator('.preview-viewport.miniprogram').waitFor();
  if(process.env.SRAVX_CATEGORY_SCREENSHOT){fs.mkdirSync(require('node:path').dirname(process.env.SRAVX_CATEGORY_SCREENSHOT),{recursive:true});await page.screenshot({path:process.env.SRAVX_CATEGORY_SCREENSHOT,fullPage:true});}
  await page.setViewportSize({width:760,height:1000});
  assert.ok(await page.locator('.category-context').isVisible());
  fail=true;await page.getByRole('button',{name:'查询',exact:true}).click();
  await page.getByText('模拟加载失败',{exact:true}).waitFor();
  fail=false;await page.getByRole('button',{name:'重试加载'}).click();
  await page.getByText('模拟加载失败',{exact:true}).waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({hierarchy:true,searchParentContext:true,webAndMiniLocations:true,channelShortcuts:true,refresh:true,sharedSavePayload:true,mobile:true,errorRetry:true,pageErrors:0,productionRequests:0}));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
