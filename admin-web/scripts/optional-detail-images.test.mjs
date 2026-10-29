import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {productInput,productUpdateInput} from '../../server/src/media/admin-catalog-input.js';
const fulfillment={shippingType:'normal',shipDeadlineDays:2,shippingPromise:'测试'};
const base={name:'测试商品',categoryId:35,series:'accessories',toolGroup:'accessories',price:1,coverImageIntentId:'00000000-0000-4000-8000-000000000001',...fulfillment,specs:[{name:'测试规格',price:1,...fulfillment}]};
test('new products accept absent or empty detail images',()=>{
 assert.deepEqual(productInput(base).detailImageIntentIds,[]);assert.deepEqual(productInput({...base,detailImageIntentIds:[]}).detailImageIntentIds,[]);
});
test('updates accept empty detail images; cover and spec prices stay protected',()=>{
 assert.deepEqual(productUpdateInput({...base,coverImage:{existingObjectKey:'catalog/products/test.png'},images:[],detailImages:[],specs:base.specs}).detailImages,[]);
 assert.throws(()=>productInput({...base,coverImageIntentId:null}));assert.throws(()=>productInput({...base,specs:[{...base.specs[0],price:0}]}));
});
test('editor labels optional detail images and has no minimum detail-image guard',()=>{
 const source=fs.readFileSync(new URL('../src/views/product/ProductCreate.vue',import.meta.url),'utf8');assert.match(source,/详情展示（选填）/);assert.doesNotMatch(source,/detailUploadFiles\.value\.length === 0/);assert.match(source,/coverUploadFiles\.value\.length === 0/);
});
