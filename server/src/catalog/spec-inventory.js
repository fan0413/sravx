// Product rows remain the lock and aggregate used by older order consumers.
// Names are retained even when a specification is removed, so old refunds can
// return inventory to the original specification without changing the new one.
export async function changeSpecStock(connection, productId, name, delta) {
  if (!name) return;
  const [[row]] = await connection.execute('SELECT stock FROM product_spec_inventory WHERE product_id = ? AND spec_name = ? FOR UPDATE', [productId, name]);
  if (!row) return; // Unallocated legacy products still share their original pool.
  const [result] = await connection.execute('UPDATE product_spec_inventory SET stock = stock + ? WHERE product_id = ? AND spec_name = ? AND stock + ? >= 0', [delta, productId, name, delta]);
  if (result.affectedRows !== 1) throw new Error('PRODUCT_OUT_OF_STOCK');
}

export async function saveSpecInventory(connection, productId, specs) {
  if (!specs.length || specs.some(spec => !Number.isSafeInteger(spec.stock) || spec.stock < 0 || spec.stock > 1000000)) throw new Error('SPEC_STOCK_REQUIRED');
  const names = specs.map(spec => spec.name.toLocaleLowerCase());
  if (new Set(names).size !== names.length) throw new Error('DUPLICATE_SPEC_NAME');
  const [old] = await connection.execute('SELECT spec_name, stock FROM product_spec_inventory WHERE product_id = ? FOR UPDATE', [productId]);
  if (old.some(row => Number(row.stock) > 0 && !names.includes(row.spec_name.toLocaleLowerCase()))) throw new Error('SPEC_WITH_STOCK_CANNOT_REMOVE');
  const [pending] = await connection.execute("SELECT DISTINCT oi.spec_desc FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE oi.product_id = ? AND o.status IN ('pending_payment','paid','refunding')", [productId]);
  if (pending.some(row => row.spec_desc && !names.includes(row.spec_desc.toLocaleLowerCase()))) throw new Error('SPEC_WITH_ORDERS_CANNOT_REMOVE');
  for (const spec of specs) await connection.execute('INSERT INTO product_spec_inventory (product_id, spec_name, stock) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE stock = VALUES(stock)', [productId, spec.name, spec.stock]);
  const stock = specs.reduce((sum, spec) => sum + spec.stock, 0);
  await connection.execute('UPDATE products SET stock = ? WHERE id = ?', [stock, productId]);
}
