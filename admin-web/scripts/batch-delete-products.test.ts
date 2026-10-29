import test from 'node:test';
import assert from 'node:assert/strict';
import { batchDeleteProducts } from '../src/lib/batch-delete-products.ts';
test('sequential calls keep partial failure details without retries', async()=>{
 const calls:number[]=[], progress:number[]=[];
 const result=await batchDeleteProducts([{id:1,name:'A'},{id:2,name:'B'},{id:3,name:'C'}],async id=>{calls.push(id);if(id===2)throw Error('关联订单，拒绝删除');},n=>progress.push(n));
 assert.deepEqual(calls,[1,2,3]);assert.deepEqual(progress,[1,2,3]);assert.deepEqual(result.succeeded.map(x=>x.id),[1,3]);assert.equal(result.failed[0]?.reason,'关联订单，拒绝删除');
});
test('invalid or duplicate selection never starts deleting',async()=>{
 let calls=0;
 for(const rows of [[],[{id:1,name:'A'},{id:1,name:'B'}],[{id:-1,name:'A'}],Array.from({length:51},(_,i)=>({id:i+1,name:'A'}))])await assert.rejects(batchDeleteProducts(rows,async()=>{calls++;}));
 assert.equal(calls,0);
});
