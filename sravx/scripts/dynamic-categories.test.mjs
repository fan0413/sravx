import test from 'node:test';import assert from 'node:assert/strict';
import {categoryToolKey,catalogToolOptions,productClassification,categoriesForSeries} from '../common/product-classification.mjs';
import {catalogRoute} from '../common/catalog-route.mjs';
const rows=[{id:23,name:'Pro',is_show:1},{id:36,parent_id:23,name:'弯鱼骨',is_show:1},{id:17,name:'Basic',is_show:1},{id:37,parent_id:23,name:'隐藏',is_show:0}];
test('custom options retain their category labels, ownership, and URL filters',()=>{
 assert.equal(categoryToolKey(rows[1]),'category-36');
 assert.ok(catalogToolOptions(rows,'pro').some(x=>x.key==='category-36'&&x.label==='弯鱼骨'));
 assert.ok(!catalogToolOptions(rows,'basic').some(x=>x.key==='category-36'));
 assert.ok(!catalogToolOptions(rows,'pro').some(x=>x.key==='category-37'));
 assert.deepEqual(categoriesForSeries(rows,'pro','category-36').map(x=>x.id),[36]);
 assert.equal(catalogRoute('#/pages/shop/index?series=pro&tool=category-36').tool,'category-36');
});
test('saved and legacy custom products resolve to the same tool key',()=>{
 assert.deepEqual(productClassification({classification_source:'normalized',series:'pro',tool_group:'category-36'}),{series:'pro',tool:'category-36'});
 assert.deepEqual(productClassification({category_id:36},rows),{series:'pro',tool:'category-36'});
 assert.equal(productClassification({params:{目录系列:'pro',目录分类:'category-36'}}).tool,'category-36');
});
