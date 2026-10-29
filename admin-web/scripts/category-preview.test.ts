import test from 'node:test';
import assert from 'node:assert/strict';
import { previewCategories, visiblePreviewProducts } from '../src/lib/category-preview.ts';
import type { CategoryRow } from '../src/api/types';
const categories: CategoryRow[] = [{ id:1,name:'Basic',sort_order:0,is_show:1,status:'active' },{ id:2,name:'直剪',parent_id:1,sort_order:0,is_show:1,status:'active' }];
const products = [{id:9,name:'测试剪刀',category_id:2,price:99999,is_on_sale:1}];
test('draft overlay is isolated and cancellation restores saved category results',()=>{
  const draft={...categories[1]!,is_show:0};
  assert.equal(visiblePreviewProducts(products,previewCategories(categories,draft)).length,0);
  assert.equal(visiblePreviewProducts(products,previewCategories(categories,null)).length,1);
  assert.equal(categories[1]!.is_show,1);
});
test('root visibility follows existing direct-category public query, not guessed inheritance',()=>{
  assert.equal(visiblePreviewProducts(products,previewCategories(categories,{...categories[0]!,is_show:0})).length,1);
});
test('off-sale and missing categories are excluded; new draft is non-mutating',()=>{
  assert.equal(visiblePreviewProducts([...products,{...products[0]!,id:10,is_on_sale:0},{...products[0]!,id:11,category_id:99}],categories).length,1);
  assert.equal(previewCategories(categories,{...categories[0]!,id:-1}).length,3);
  assert.equal(categories.length,2);
});
