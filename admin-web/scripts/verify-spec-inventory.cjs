const {chromium}=require(process.env.SRAVX_BROWSER_MODULE||'playwright'),assert=require('node:assert/strict');
const base=process.env.SRAVX_ADMIN_TEST_URL||'http://127.0.0.1:5186/';
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.SRAVX_BROWSER_EXECUTABLE});try{
 const ctx=await browser.newContext();await ctx.addInitScript(()=>sessionStorage.setItem('sravx.target.admin.session','fixture-only'));
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
 const key='catalog/products/fixture.png',saves=[];
 const product={id:1,name:'测试商品',short_name:'测试',desc:'测试描述',category_id:35,price:'1',stock:1,is_on_sale:0,cover_image:key,images:[key],detail_images:[],params:{目录系列:'accessories',目录分类:'accessories'},specs:[{name:'测试规格',price:1,stock:7,sku:'TEST',shipping_type:'normal',ship_deadline_days:2,shipping_promise:'测试'}]};
 await ctx.route('**/api/v1/**',r=>{const req=r.request(),p=new URL(req.url()).pathname;let data={id:1};
 if(p.includes('/categories'))data={list:[{id:35,name:'配件',parent_id:null,is_show:1,sort_order:0}],total:1};
 if(p==='/api/v1/admin/products/1'&&req.method()==='GET')data=product;
 if(p.includes('/temporary-urls'))data={urls:{[key]:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jU1sAAAAASUVORK5CYII='}};
 if(p==='/api/v1/admin/products/1'&&req.method()==='PUT')saves.push(req.postDataJSON());
 return r.fulfill({json:{success:true,data}});});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'#/product/edit/1',{waitUntil:'domcontentloaded',timeout:60000});
 await page.getByText('详情展示（选填）',{exact:false}).waitFor();await page.locator('.spec-field').filter({hasText:'可售库存（件，必填）'}).locator('input').fill('13');await page.locator('.spec-field').filter({hasText:'可售库存（件，必填）'}).locator('input').blur();await page.getByRole('button',{name:'更新',exact:true}).click();await page.getByRole('button',{name:'确认更新',exact:true}).click();
 await page.waitForFunction(()=>document.body.innerText.includes('商品更新成功')||!document.body.innerText.includes('确认更新商品信息'));
 assert.equal(saves.length,1);assert.deepEqual(saves[0].detailImages,[]);assert.equal(saves[0].specs[0].stock,13);assert.equal(saves[0].stock,13);assert.deepEqual(errors,[]);console.log('PASS specification stock editing and aggregate submission; synthetic write only');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
