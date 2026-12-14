-- Additive migration: never invent a split for a shared multi-spec inventory.
CREATE TABLE IF NOT EXISTS product_spec_inventory (
  product_id BIGINT NOT NULL,
  spec_name VARCHAR(50) NOT NULL,
  stock INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, spec_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- Single-spec stock keeps the exact previously available quantity.
INSERT IGNORE INTO product_spec_inventory (product_id, spec_name, stock)
SELECT p.id, MIN(ps.name), p.stock FROM products p
JOIN product_specs ps ON ps.product_id = p.id
WHERE p.deleted_at IS NULL GROUP BY p.id, p.stock HAVING COUNT(*) = 1;
