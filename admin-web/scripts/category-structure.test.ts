import test from 'node:test';
import assert from 'node:assert/strict';
import { categoryTree, categoryPath, categoryBranch } from '../src/lib/category-structure.ts';
import type { CategoryRow } from '../src/api/types';
const row = (id: number, name: string, parent_id: number | null = null, sort_order = 0): CategoryRow => ({ id, name, parent_id, sort_order, status: 'active', is_show: 1 });
const rows = [row(1,'Basic'),row(2,'Pro',null,1),row(3,'直剪',1),row(4,'直剪',2),row(5,'弯剪',1,1)];
test('groups identical tool names under their actual series', () => {
  const tree = categoryTree(rows, rows);
  assert.deepEqual(tree.map(x => [x.label,x.children.map(c=>c.id)]), [['Basic',[3,5]],['Pro',[4]]]);
  assert.equal(categoryPath(rows[2]!,rows),'Basic / 直剪');
  assert.equal(categoryPath(rows[3]!,rows),'Pro / 直剪');
});
test('filtered child retains its parent without mixing another series',()=>{
  assert.deepEqual(categoryTree(rows,[rows[3]!]).map(x=>[x.id,x.children.map(c=>c.id)]),[[2,[4]]]);
});
test('matching a parent keeps its child context and orders siblings deterministically',()=>{
  assert.deepEqual(categoryTree([...rows].reverse(),[rows[0]!])[0]?.children.map(x=>x.id),[3,5]);
});
test('branch shows selected series and children or a single selected tool',()=>{
  assert.deepEqual(categoryBranch(1,rows).map(x=>x.id),[1,3,5]);
  assert.deepEqual(categoryBranch(4,rows).map(x=>x.id),[4]);
  assert.equal(categoryBranch(null,rows).length,5);
});
test('empty filter does not leak hidden matches and orphan rows stay discoverable',()=>{
  assert.deepEqual(categoryTree(rows,[]),[]);
  const orphan=row(9,'直剪',99);
  assert.equal(categoryTree([...rows,orphan],[orphan])[0]?.label,'待核查归属 · 直剪');
  assert.equal(categoryPath(orphan,rows),'父级缺失 / 直剪');
});
