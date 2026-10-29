// Deletes synthetic fixtures only. Every API request is intercepted.
const {chromium}=require(process.env.SRAVX_BROWSER_MODULE||'playwright');
const assert=require('node:assert/strict');
const base=process.env.SRAVX_ADMIN_TEST_URL||'http://127.0.0.1:5186/';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.SRAVX_BROWSER_EXECUTABLE});
 try{
  const ctx=await browser.newContext();await ctx.addInitScript(()=>sessionStorage.setItem('sravx.target.admin.session','fixture-only'));
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
  let rows=[{id:17,name:'Basic',parent_id:null},{id:18,name:'直剪',parent_id:17,product_count:99},{id:19,name:'弯剪',parent_id:17,product_count:0}].map(x=>({...x,is_show:1,sort_order:0}));
  let deletes=0,productFailure=false,deleteStatus=409;
  await ctx.route('**/api/v1/**',r=>{
    const req=r.request(),url=new URL(req.url()),p=url.pathname;
    let data={id:1};
    if(p.includes('/admin/products')){
      if(productFailure)return r.fulfill({status:503,json:{success:false,error:{message:'商品关联核查失败'}}});
      assert.equal(url.searchParams.has('status'),false);
      data={list:[],total:url.searchParams.get('categoryId')==='19'?2:0};
    }else if(p.includes('/catalog/products'))data=[];
    else if(p.includes('/categories')){
      if(req.method()==='DELETE'){
        deletes++;
        if(deleteStatus!==200)return r.fulfill({status:deleteStatus,json:{success:false,error:{message:deleteStatus===409?'分类仍有关联商品，不能删除':'没有删除权限'}}});
        rows=rows.filter(x=>x.id!==18);data={id:18};
      }else data={list:rows,total:rows.length};
    }
    return r.fulfill({json:{success:true,data}});
  });
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'#/category/list');
  const row=name=>page.locator('.el-table__body-wrapper tbody tr').filter({hasText:name});
  const remove=name=>row(name).getByRole('button',{name:'删除',exact:true}).click();
  await row('Basic / 直剪').waitFor();
  await page.locator('.el-table__body-wrapper tbody tr').filter({hasText:'顶级系列'}).getByRole('button',{name:'删除',exact:true}).click();
  await page.getByText(/此系列仍有子分类/).waitFor();assert.equal(deletes,0);
  await page.getByRole('dialog').getByRole('button',{name:'关闭',exact:true}).click();
  await remove('Basic / 弯剪');await page.getByText(/当前分类共 2 件关联商品/).waitFor();assert.equal(deletes,0);
  await page.getByRole('dialog').getByRole('button',{name:'关闭',exact:true}).click();
  // A stale positive product_count must not disable a genuinely empty category.
  await remove('Basic / 直剪');await page.getByRole('button',{name:'取消',exact:true}).click();assert.equal(deletes,0);
  await remove('Basic / 直剪');await page.getByRole('button',{name:'确认删除',exact:true}).click();
  await page.getByText('分类仍有关联商品，不能删除',{exact:true}).waitFor();assert.equal(deletes,1);
  deleteStatus=403;
  await remove('Basic / 直剪');await page.getByRole('button',{name:'确认删除',exact:true}).click();
  await page.getByText('没有删除权限',{exact:true}).waitFor();assert.equal(deletes,2);
  productFailure=true;await remove('Basic / 直剪');await page.getByText('商品关联核查失败',{exact:true}).waitFor();assert.equal(deletes,2);
  productFailure=false;deleteStatus=200;
  await page.locator('.category-tree-panel').getByText('直剪',{exact:true}).click();
  await remove('Basic / 直剪');await page.getByRole('button',{name:'确认删除',exact:true}).click();
  await page.getByText('分类已删除',{exact:true}).waitFor();await row('Basic / 直剪').waitFor({state:'hidden'});
  assert.equal(await page.locator('.category-tree-panel').getByText('直剪',{exact:true}).count(),0);
  assert.equal(deletes,3);assert.deepEqual(errors,[]);
  console.log('PASS child/product protections, stale counts, cancel, backend 409/403, failed preflight, successful fixture deletion and tree refresh; no production writes');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
