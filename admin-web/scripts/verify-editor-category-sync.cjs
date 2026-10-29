const {chromium}=require(process.env.SRAVX_BROWSER_MODULE||'playwright'),assert=require('node:assert/strict');
const base=process.env.SRAVX_ADMIN_TEST_URL||'http://127.0.0.1:5186/';
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.SRAVX_BROWSER_EXECUTABLE});try{
 const ctx=await browser.newContext();await ctx.addInitScript(()=>sessionStorage.setItem('sravx.target.admin.session','fixture-only'));
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
 let cats=[{id:17,name:'Basic',parent_id:null,is_show:1,sort_order:0},{id:18,name:'鱼骨剪',parent_id:17,is_show:1,sort_order:0}];let writes=0;
 await ctx.route('**/api/v1/**',r=>{const u=new URL(r.request().url());let data={id:1};if(r.request().method()!=='GET'){writes++;return r.abort();}
 if(u.pathname.includes('/categories'))data={list:cats,total:cats.length};
 if(u.pathname.includes('/admin/products')){const page=Number(u.searchParams.get('page')||1),size=Number(u.searchParams.get('pageSize')||50);data={list:Array.from({length:Math.min(size,55-(page-1)*size)},(_,i)=>({id:130+(page-1)*size+i,name:'测试商品'+i,price:'99999',category_id:18,stock:10,is_on_sale:1})),total:55};}
 return r.fulfill({json:{success:true,data}});});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'#/product/create',{waitUntil:'domcontentloaded'});
 const selects=page.locator('.classification-fields .el-select');await selects.first().click();await page.getByRole('option',{name:'Basic',exact:true}).click();
 await selects.nth(1).click();const tools=page.locator('.el-select-dropdown:visible').last();assert.equal(await tools.getByRole('option').count(),1);await tools.getByRole('option',{name:'鱼骨剪',exact:true}).click();
 assert.match(await selects.nth(2).innerText(),/Basic \/ 鱼骨剪/);
 await page.getByPlaceholder('请输入商品名称',{exact:true}).fill('草稿不应丢失');
 cats=[cats[0],{id:19,name:'直剪',parent_id:17,is_show:1,sort_order:0}];
 await page.getByRole('button',{name:'刷新分类',exact:true}).click();
 await selects.nth(1).click();await page.getByRole('option',{name:'直剪',exact:true}).waitFor();assert.equal(await page.getByRole('option',{name:'鱼骨剪',exact:true}).count(),0);await page.keyboard.press('Escape');
 assert.equal(await page.getByPlaceholder('请输入商品名称',{exact:true}).inputValue(),'草稿不应丢失');
 await page.goto(base+'#/product/list',{waitUntil:'domcontentloaded'});await page.getByText('测试商品0',{exact:true}).waitFor();
 let cells=page.locator('.el-table__body-wrapper tbody tr').first().locator('td');assert.equal((await cells.nth(1).innerText()).trim(),'1');assert.equal((await cells.nth(2).innerText()).trim(),'130');
 await page.locator('.el-pagination .btn-next').click();await page.waitForFunction(()=>document.querySelector('.el-table__body-wrapper tbody tr td:nth-child(2)')?.textContent.trim()==='51');
 assert.equal((await cells.nth(2).innerText()).trim(),'180');assert.equal(writes,0);assert.deepEqual(errors,[]);
 console.log('PASS configured category options, removed-category refresh, draft retention, sequence 1/51 and original IDs 130/180, no writes');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
