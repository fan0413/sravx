import test from 'node:test';
import assert from 'node:assert/strict';
import { changeSpecStock, saveSpecInventory } from '../src/catalog/spec-inventory.js';

function fixture() {
  const inventory = new Map([['A', 2], ['B', 5]]); let total = 7;
  const connection = { async execute(sql, args) {
    if (sql.startsWith('SELECT DISTINCT')) return [[]];
    if (sql.startsWith('SELECT spec_name')) return [[...inventory].map(([spec_name, stock]) => ({ spec_name, stock }))];
    if (sql.startsWith('SELECT stock')) return [inventory.has(args[1]) ? [{ stock: inventory.get(args[1]) }] : []];
    if (sql.startsWith('INSERT INTO')) { inventory.set(args[1], args[2]); return [{ affectedRows: 1 }]; }
    if (sql.startsWith('UPDATE products')) { total = args[0]; return [{ affectedRows: 1 }]; }
    const [delta, , name] = args;
    if (inventory.get(name) + delta < 0) return [{ affectedRows: 0 }];
    inventory.set(name, inventory.get(name) + delta); return [{ affectedRows: 1 }];
  }};
  return { connection, inventory, total: () => total };
}
test('specification reservation cannot consume another specification and cancellation restores only its own pool', async () => {
  const f = fixture();
  await assert.rejects(changeSpecStock(f.connection, 1, 'A', -3), /PRODUCT_OUT_OF_STOCK/);
  await changeSpecStock(f.connection, 1, 'A', -2);
  assert.equal(f.inventory.get('A'), 0); assert.equal(f.inventory.get('B'), 5);
  await changeSpecStock(f.connection, 1, 'A', 2); assert.equal(f.inventory.get('A'), 2);
});
test('saving derives total, rejects missing quantities and prevents losing stocked specifications', async () => {
  const f = fixture();
  await assert.rejects(saveSpecInventory(f.connection, 1, [{ name: 'A', stock: null }]), /SPEC_STOCK_REQUIRED/);
  await assert.rejects(saveSpecInventory(f.connection, 1, [{ name: 'A', stock: 1 }]), /CANNOT_REMOVE/);
  await saveSpecInventory(f.connection, 1, [{ name: 'A', stock: 3 }, { name: 'B', stock: 4 }]);
  assert.equal(f.total(), 7);
});
