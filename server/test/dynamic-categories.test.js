import test from 'node:test';
import assert from 'node:assert/strict';
import { classificationInput, classificationFilters, classificationSql, saveClassification } from '../src/catalog/classification.js';
import { productInput, productUpdateInput } from '../src/media/admin-catalog-input.js';

test('custom category keys survive product create/update and SQL-bound filtering',()=>{
 const payload={name:'模拟商品',price:5,categoryId:36,shippingType:'normal',shipDeadlineDays:2,shippingPromise:'模拟',params:{目录系列:'pro',目录分类:'category-36'}};
 assert.equal(productInput(payload,{existing:true}).params.目录分类,'category-36');
 assert.equal(productUpdateInput({...payload,images:[],detailImages:[]}).params.目录分类,'category-36');
 for(const normalized of [true,false]){const values=[];const filters=classificationFilters(classificationSql(normalized),{series:'pro',toolGroup:'category-36'},values);assert.deepEqual(values,['pro','category-36']);assert.equal(filters.length,2);}
 for(const value of ['category-0','category--1','category-36 OR 1=1','random'])assert.throws(()=>classificationInput({series:'pro',toolGroup:value}));
});

test('custom key must match both the real category ID and its series',async()=>{
 const writes=[];let row={id:36,name:'弯鱼骨',parent_id:23,root_name:'Pro'};
 const c={async execute(sql,values){if(sql.startsWith('SELECT'))return [[row]];writes.push(values);return [{affectedRows:1}];}};
 await saveClassification(c,1,{categoryId:36,series:'pro',toolGroup:'category-36'});
 assert.deepEqual(writes,[[1,'pro','category-36']]);
 await assert.rejects(saveClassification(c,1,{categoryId:36,series:'pro',toolGroup:'category-37'}));
 await assert.rejects(saveClassification(c,1,{categoryId:36,series:'basic',toolGroup:'category-36'}));
 row={...row,parent_id:null};await assert.rejects(saveClassification(c,1,{categoryId:36,series:'pro',toolGroup:'category-36'}));
 assert.equal(writes.length,1);
});
