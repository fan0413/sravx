const {chromium}=require(process.env.SRAVX_BROWSER_MODULE||'playwright');
const assert=require('node:assert/strict');
const base=process.env.SRAVX_ADMIN_TEST_URL||'http://127.0.0.1:5186/';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.SRAVX_BROWSER_EXECUTABLE});
 try{
 const ctx=await browser.newContext();await ctx.addInitScript(()=>sessionStorage.setItem('sravx.target.admin.session','fixture-only'));
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
 let cats=[{id:17,name:'Basic',parent_id:null},{id:18,name:'直剪',parent_id:17}].map(x=>({...x,is_show:1,sort_order:0}));
 let products=Array.from({length:22},(_,i)=>({id:i+1,name:'测试商品'+(i+1),category_id:18,is_on_sale:i%2,stock:10}));
 const removed=[];let forbidden=false,failed=false;
 await ctx.route('**/api/v1/**',r=>{
 const req=r.request(),u=new URL(req.url()),p=u.pathname;let data={id:1};
 if(p.includes('/catalog/products'))data=[];
 else if(p==='/api/v1/admin/products'){
  assert.equal(u.searchParams.has('status'),false);
  if(failed)return r.fulfill({status:503,json:{success:false,error:{message:'测试列表失败'}}});
  const filtered=products.filter(x=>x.category_id===Number(u.searchParams.get('categoryId')));const size=Number(u.searchParams.get('pageSize'));const page=Number(u.searchParams.get('page'));
  data={list:filtered.slice((page-1)*size,page*size),total:filtered.length};
 }else if(/\/admin\/products\/\d+$/.test(p)){
  const id=Number(p.split('/').pop());
  if(req.method()==='DELETE'){
   if(forbidden)return r.fulfill({status:403,json:{success:false,error:{message:'测试拒绝删除'}}});
   removed.push(id);products=products.filter(x=>x.id!==id);data={id};
  }else data={id,specs:[{name:'7.0英寸演示规格'}]};
 }else if(p.includes('/categories')){
  if(req.method()==='DELETE'){const id=Number(p.split('/').pop());assert.equal(products.filter(x=>x.category_id===id).length,0);cats=cats.filter(x=>x.id!==id);data={id};}
  else data={list:cats,total:cats.length};
 }
 return r.fulfill({json:{success:true,data}});
 });
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'#/category/list');
 await page.locator('.el-table__body-wrapper tbody tr').filter({hasText:'Basic / 直剪'}).getByRole('button',{name:'删除',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'删除前处理 · Basic / 直剪',exact:true});await dialog.getByText('当前分类共 22 件关联商品，含下架商品。',{exact:true}).waitFor();
 assert.equal(await dialog.locator('tbody tr').count(),20);await dialog.getByText('下架',{exact:true}).first().waitFor();
  if(process.env.SRAVX_DIALOG_SCREENSHOT) {
    await dialog.evaluate(node => Promise.all(node.getAnimations({subtree:true}).filter(animation => animation.effect?.getTiming().iterations !== Infinity).map(animation => animation.finished)));
    await page.screenshot({path:process.env.SRAVX_DIALOG_SCREENSHOT,animations:'disabled',fullPage:false});
  }
 await dialog.getByRole('button',{name:'查看规格',exact:true}).first().click();await dialog.getByText('7.0英寸演示规格',{exact:true}).waitFor();
 await dialog.getByRole('button',{name:'删除商品',exact:true}).first().click();await page.getByRole('button',{name:'取消',exact:true}).click();assert.equal(removed.length,0);
 forbidden=true;await dialog.getByRole('button',{name:'删除商品',exact:true}).first().click();await page.getByRole('button',{name:'确认删除商品',exact:true}).click();await page.getByText('测试拒绝删除',{exact:true}).waitFor();assert.equal(removed.length,0);
 forbidden=false;await dialog.locator('.el-pager li').filter({hasText:/^2$/}).click();await dialog.getByText('测试商品22',{exact:true}).waitFor();assert.equal(await dialog.locator('tbody tr').count(),2);
 for(let n=0;n<2;n++) {await dialog.getByRole('button',{name:'删除商品',exact:true}).last().click();await page.getByRole('button',{name:'确认删除商品',exact:true}).click();await dialog.getByText(`当前分类共 ${21-n} 件关联商品，含下架商品。`,{exact:true}).waitFor();}
 assert.equal(await dialog.locator('tbody tr').count(),20);assert.match(page.url(),/category\/list/);
 failed=true;await dialog.getByRole('button',{name:'刷新列表',exact:true}).click();await dialog.getByText('测试列表失败',{exact:true}).waitFor();
 failed=false;await dialog.getByRole('button',{name:'重试关联商品'}).click();await dialog.locator('tbody tr').first().waitFor();
 // Simulate the catalog becoming empty outside this modal, then recheck before category deletion.
 products=[];await dialog.getByRole('button',{name:'刷新列表',exact:true}).click();await dialog.getByText('当前分类共 0 件关联商品，含下架商品。',{exact:true}).waitFor();
 await dialog.getByRole('button',{name:'继续删除此空分类'}).click();await page.getByRole('button',{name:'确认删除',exact:true}).click();await dialog.waitFor({state:'hidden'});
 assert.equal(cats.length,1);assert.deepEqual(errors,[]);
 // Root opens the same modal without navigation, even when it has children.
 assert.equal(removed.length,2);console.log('PASS inline products incl off-sale, specs, pagination, cancel, 403, last-page correction, errors/retry, empty-category follow-up; synthetic writes only');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
