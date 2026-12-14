import test from 'node:test';import assert from 'node:assert/strict';
import {editorSeries,editorTools,editorCategories} from '../src/lib/editor-categories.ts';
import type { CategoryRow } from '../src/api/types';
const row=(id:number,name:string,parent_id:number|null=null,is_show=1,sort_order=0):CategoryRow=>({id,name,parent_id,is_show,sort_order,status:is_show?'active':'disabled'});
test('options only include configured active series and their actual children',()=>{
 const rows=[row(1,'Basic'),row(2,'Pro'),row(3,'Master',null,0),row(4,'鱼骨剪',1),row(5,'直剪',2),row(6,'弯剪',1,0),row(7,'直剪',99)];
 assert.deepEqual(editorSeries(rows).map(x=>x.key),['basic','pro']);assert.deepEqual(editorTools(rows,'basic').map(x=>x.key),['fishbone']);
 assert.deepEqual(editorCategories(rows,'pro','straight').map(x=>x.id),[5]);assert.deepEqual(editorCategories(rows,'master'),[]);
 assert.deepEqual(editorTools(rows.filter(x=>x.id!==4),'basic'),[]);
});
test('accessories and same-level sorting are preserved without guessing ownership',()=>{
 const rows=[row(1,'配件'),row(2,'收纳',1,1,2),row(3,'养护',1,1,1)];assert.deepEqual(editorCategories(rows,'accessories').map(x=>x.id),[1,3,2]);
});

test('new tool names appear and use stable category IDs after refresh or rename',()=>{
 const rows=[row(23,'Pro'),row(36,'弯鱼骨',23),row(17,'Basic'),row(37,'隐藏工具',23,0)];
 assert.deepEqual(editorTools(rows,'pro'),[{key:'category-36',label:'弯鱼骨'}]);
 assert.deepEqual(editorCategories(rows,'pro','category-36').map(x=>x.id),[36]);
 assert.deepEqual(editorCategories(rows,'basic','category-36'),[]);
 assert.equal(editorTools(rows.map(x=>x.id===36?{...x,name:'弯鱼骨剪'}:x),'pro')[0]?.key,'category-36');
});
