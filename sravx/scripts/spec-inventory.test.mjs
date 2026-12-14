import test from 'node:test';
import assert from 'node:assert/strict';
import { modelOptions, purchaseItem, selectionStock } from '../common/web-purchase.mjs';
test('web and mini use the selected specification inventory instead of aggregate inventory', () => {
  const p = { id: 1, stock: 7, specs: [{ name: 'A', price: 10, stock: 0 }, { name: 'B', price: 20, stock: 7 }] };
  const [a, b] = modelOptions(p);
  assert.equal(a.available, false); assert.equal(b.available, true);
  assert.equal(selectionStock(p, null, a), 0);
  assert.throws(() => purchaseItem(p, a, null, 1), /不可购买/);
  assert.throws(() => purchaseItem(p, b, null, 8), /库存/);
  assert.equal(purchaseItem(p, b, null, 1).price, 20);
});
