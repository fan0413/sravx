import { saveSpecInventory } from '../catalog/spec-inventory.js';
import { classificationInput, classificationSql, classificationFilters, saveClassification } from '../catalog/classification.js';

function integer(value, fallback = null) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : fallback;
}

function pageWindow({ page, pageSize }) {
  const limit = Math.min(100, integer(pageSize, 50));
  return { limit, offset: (integer(page, 1) - 1) * limit };
}

function parseJson(value) {
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value); } catch { return value; }
}

function normalizeProduct(row) {
  return { ...row, images: parseJson(row.images), params: parseJson(row.params), detail_images: parseJson(row.detail_images) };
}

function normalizeOptionalWriteFields(input) {
  const fulfillment = value => ({ ...value, shippingDelayReason: value.shippingDelayReason ?? '', shippingNote: value.shippingNote ?? '' });
  return { ...fulfillment(input), specs: input.specs.map(spec => ({ ...fulfillment(spec), image: spec.image ?? null, cardImage: spec.cardImage ?? '' })) };
}

export function createMysqlAdminCatalogRepository(pool, { normalizedCatalog = false, specInventory = false } = {}) {
  if (!pool || typeof pool.execute !== 'function') throw new Error('A MySQL pool is required.');
  const classification = classificationSql(normalizedCatalog);
  classification.join = classification.join.replace('INNER JOIN', 'LEFT JOIN');
  async function validateCategoryParent(input, id = null) {
    if (!input.parentId) return;
    if (Number(input.parentId) === Number(id)) throw new Error('Category cannot parent itself.');
    const [parents] = await pool.execute('SELECT id, parent_id FROM categories WHERE id = ? AND deleted_at IS NULL LIMIT 1', [input.parentId]);
    if (parents.length !== 1 || parents[0].parent_id) throw new Error('Category parent must be an existing root.');
    if (id) {
      const [children] = await pool.execute('SELECT id FROM categories WHERE parent_id = ? AND deleted_at IS NULL LIMIT 1', [id]);
      if (children.length) throw new Error('Category with children cannot become a child.');
    }
  }
  return Object.freeze({
    async overview() {
      const [[users], [products], [banners], [scissors]] = await Promise.all([
        pool.execute("SELECT COUNT(*) AS total, COALESCE(SUM(status = 'active'), 0) AS active FROM users WHERE status <> 'deleted'"),
        pool.execute('SELECT COUNT(*) AS total, COALESCE(SUM(is_on_sale = 1), 0) AS onSale, COALESCE(SUM(stock < 10), 0) AS lowStock FROM products WHERE deleted_at IS NULL'),
        pool.execute('SELECT COALESCE(SUM(is_active = 1), 0) AS online FROM banners WHERE deleted_at IS NULL'),
        pool.execute("SELECT COUNT(*) AS total, COALESCE(SUM(status = 'unused'), 0) AS unused, COALESCE(SUM(status = 'bound'), 0) AS bound FROM scissors WHERE deleted_at IS NULL")
      ]);
      return {
        users: { total: Number(users[0]?.total || 0), active: Number(users[0]?.active || 0) },
        products: { total: Number(products[0]?.total || 0), onSale: Number(products[0]?.onSale || 0), lowStock: Number(products[0]?.lowStock || 0) },
        orders: { total: 0, paid: 0, pending: 0, fulfilled: 0 },
        gmv: { total: 0, week: 0 },
        refunds: { pending: 0 },
        coupons: { active: 0 },
        scissors: { total: Number(scissors[0]?.total || 0), unused: Number(scissors[0]?.unused || 0), bound: Number(scissors[0]?.bound || 0) },
        banners: { online: Number(banners[0]?.online || 0) }
      };
    },
    async listCategories({ keyword, isShow, page, pageSize } = {}) {
      const { limit, offset } = pageWindow({ page, pageSize });
      const filters = ['deleted_at IS NULL'];
      const values = [];
      if (typeof keyword === 'string' && keyword.trim()) {
        filters.push('(name LIKE ? OR description LIKE ?)');
        const term = `%${keyword.trim().slice(0, 50)}%`;
        values.push(term, term);
      }
      if (isShow === 0 || isShow === 1) { filters.push('is_show = ?'); values.push(isShow); }
      const where = filters.join(' AND ');
      const [rows] = await pool.execute(`SELECT id, parent_id, name, icon, image, description, level, sort_order, is_show, is_nav, product_count, created_at, updated_at FROM categories WHERE ${where} ORDER BY sort_order ASC, id ASC LIMIT ? OFFSET ?`, [...values, limit, offset]);
      const [totals] = await pool.execute(`SELECT COUNT(*) AS total FROM categories WHERE ${where}`, values);
      return { list: rows, total: Number(totals[0]?.total || 0) };
    },
    async listBanners({ keyword, position, isActive, page, pageSize } = {}) {
      const { limit, offset } = pageWindow({ page, pageSize });
      const filters = ['deleted_at IS NULL'];
      const values = [];
      if (typeof keyword === 'string' && keyword.trim()) { filters.push('(title LIKE ? OR subtitle LIKE ?)'); const term = `%${keyword.trim().slice(0, 100)}%`; values.push(term, term); }
      if (typeof position === 'string' && position.trim()) { filters.push('position = ?'); values.push(position.trim().slice(0, 50)); }
      if (isActive === 0 || isActive === 1) { filters.push('is_active = ?'); values.push(isActive); }
      const where = filters.join(' AND ');
      const [rows] = await pool.execute(`SELECT id, title, subtitle, image, mobile_image, link_type, link_value, link_param, position, sort_order, is_active, start_time, end_time, click_count, created_at, updated_at FROM banners WHERE ${where} ORDER BY sort_order ASC, id DESC LIMIT ? OFFSET ?`, [...values, limit, offset]);
      const [totals] = await pool.execute(`SELECT COUNT(*) AS total FROM banners WHERE ${where}`, values);
      return { list: rows.map((row) => ({ ...row, link_param: parseJson(row.link_param) })), total: Number(totals[0]?.total || 0) };
    },
    async listProducts({ keyword, categoryId, status, lowStock, sku, shippingType, series, toolGroup, page, pageSize } = {}) {
      const { limit, offset } = pageWindow({ page, pageSize });
      const filters = ['p.deleted_at IS NULL'];
      const values = [];
      filters.push(...classificationFilters(classification, { series, toolGroup }, values));
      if (typeof keyword === 'string' && keyword.trim()) { filters.push('(p.name LIKE ? OR p.short_name LIKE ? OR p.`desc` LIKE ?)'); const term = `%${keyword.trim().slice(0, 80)}%`; values.push(term, term, term); }
      const category = integer(categoryId); if (category) { filters.push('p.category_id = ?'); values.push(category); }
      if (status === 0 || status === 1) { filters.push('p.is_on_sale = ?'); values.push(status); }
      if (integer(lowStock)) { filters.push('p.stock <= ?'); values.push(integer(lowStock)); }
      if (typeof sku === 'string' && sku.trim()) { filters.push('EXISTS (SELECT 1 FROM product_specs ps WHERE ps.product_id = p.id AND ps.sku LIKE ?)'); values.push(`%${sku.trim().slice(0, 64)}%`); }
      if (typeof shippingType === 'string' && shippingType.trim()) { filters.push('p.shipping_type = ?'); values.push(shippingType.trim().slice(0, 32)); }
      const where = filters.join(' AND ');
      const columns = 'p.id, p.name, p.short_name, p.`desc`, p.price, p.category_id, p.cover_image, p.images, p.detail_images, p.params, p.scissors_card_image, p.stock, p.reserved_stock, p.sales_count, p.is_on_sale, p.is_recommend, p.allow_coupon, p.warranty_months, p.shipping_type, p.ship_deadline_days, p.shipping_promise, p.shipping_delay_reason, p.shipping_note, p.sort_order, p.created_at, p.updated_at';
      const [rows] = await pool.execute(`SELECT ${columns}${classification.select} FROM products p${classification.join} WHERE ${where} ORDER BY p.sort_order ASC, p.id DESC LIMIT ? OFFSET ?`, [...values, limit, offset]);
      const [totals] = await pool.execute(`SELECT COUNT(*) AS total FROM products p${classification.join} WHERE ${where}`, values);
      return { list: rows.map(normalizeProduct), total: Number(totals[0]?.total || 0) };
    },
    async getProduct(id) {
      const productId = integer(id); if (!productId) return null;
      const [products] = await pool.execute(`SELECT p.*${classification.select} FROM products p${classification.join} WHERE p.id = ? AND p.deleted_at IS NULL LIMIT 1`, [productId]);
      if (products.length !== 1) return null;
      const [specs] = await pool.execute('SELECT id, name, sku, shipping_type, ship_deadline_days, shipping_promise, shipping_delay_reason, shipping_note, image, card_image, price, sort_order FROM product_specs WHERE product_id = ? ORDER BY sort_order ASC, id ASC', [productId]);
      if (specInventory) {
        const [inventory] = await pool.execute('SELECT spec_name, stock FROM product_spec_inventory WHERE product_id = ?', [productId]);
        for (const spec of specs) spec.stock = inventory.find(row => row.spec_name.toLocaleLowerCase() === spec.name.toLocaleLowerCase())?.stock ?? null;
      }
      return { ...normalizeProduct(products[0]), specs };
    },
    async restockProduct(id, stock) {
      const productId = integer(id);
      if (specInventory) throw new Error('请在商品编辑的规格中设置库存');
      const quantity = Number(stock);
      if (!productId || !Number.isInteger(quantity) || quantity < 0 || quantity > 10000000) throw new Error('Invalid stock.');
      const [result] = await pool.execute('UPDATE products SET stock = ?, updated_at = UTC_TIMESTAMP() WHERE id = ? AND deleted_at IS NULL', [quantity, productId]);
      if (result.affectedRows !== 1) return null;
      return { id: productId, stock: quantity };
    },
    async createCategory(input) {
      await validateCategoryParent(input);
      const [result] = await pool.execute(
        `INSERT INTO categories (parent_id, name, icon, image, description, level, sort_order, is_show, is_nav, product_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [input.parentId, input.name, input.icon, input.image, input.description, input.level, input.sortOrder, input.isShow, input.isNav]
      );
      return { id: Number(result.insertId) };
    },
    async getCategory(id) {
      const categoryId = integer(id); if (!categoryId) return null;
      const [rows] = await pool.execute('SELECT id, icon, image FROM categories WHERE id = ? AND deleted_at IS NULL LIMIT 1', [categoryId]);
      return rows[0] || null;
    },
    async updateCategory(id, input) {
      await validateCategoryParent(input, id);
      const [result] = await pool.execute(
        `UPDATE categories SET parent_id = ?, name = ?, icon = CASE WHEN ? THEN ? ELSE icon END, image = CASE WHEN ? THEN ? ELSE image END, description = ?, level = ?, sort_order = ?, is_show = ?, is_nav = ?
         WHERE id = ? AND deleted_at IS NULL`,
        [input.parentId, input.name, input.iconProvided ? 1 : 0, input.icon, input.imageProvided ? 1 : 0, input.image, input.description, input.level, input.sortOrder, input.isShow, input.isNav, id]
      );
      return result.affectedRows === 1;
    },
    async deleteCategory(id) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [products] = await connection.execute('SELECT 1 FROM products WHERE category_id = ? AND deleted_at IS NULL LIMIT 1', [id]);
        if (products.length) { await connection.rollback(); return 'in_use'; }
        const [children] = await connection.execute('SELECT 1 FROM categories WHERE parent_id = ? AND deleted_at IS NULL LIMIT 1', [id]);
        if (children.length) { await connection.rollback(); return 'has_children'; }
        const [result] = await connection.execute('UPDATE categories SET deleted_at = UTC_TIMESTAMP() WHERE id = ? AND deleted_at IS NULL', [id]);
        await connection.commit(); return result.affectedRows === 1 ? 'deleted' : 'missing';
      } catch (cause) { await connection.rollback(); throw cause; } finally { connection.release(); }
    },
    async createBanner(input) {
      const [result] = await pool.execute(
        `INSERT INTO banners (title, subtitle, image, mobile_image, link_type, link_value, link_param, position, sort_order, is_active, start_time, end_time, click_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [input.title, input.subtitle, input.image, input.mobileImage, input.linkType, input.linkValue, input.linkParam === null ? null : JSON.stringify(input.linkParam), input.position, input.sortOrder, input.isActive, input.startTime, input.endTime]
      );
      return { id: Number(result.insertId) };
    },
    async updateBanner(id, input) {
      const [result] = await pool.execute(
        `UPDATE banners SET title = ?, subtitle = ?, image = COALESCE(?, image), mobile_image = COALESCE(?, mobile_image), link_type = ?, link_value = ?, link_param = ?, position = ?, sort_order = ?, is_active = ?, start_time = ?, end_time = ?
         WHERE id = ? AND deleted_at IS NULL`,
        [input.title, input.subtitle, input.image, input.mobileImage, input.linkType, input.linkValue, input.linkParam === null ? null : JSON.stringify(input.linkParam), input.position, input.sortOrder, input.isActive, input.startTime, input.endTime, id]
      );
      return result.affectedRows === 1;
    },
    async deleteBanner(id) {
      const [result] = await pool.execute('UPDATE banners SET deleted_at = UTC_TIMESTAMP(), is_active = 0 WHERE id = ? AND deleted_at IS NULL', [id]);
      return result.affectedRows === 1;
    },
    async createProduct(input) {
      if (normalizedCatalog) classificationInput(input, { required: true });
      input = normalizeOptionalWriteFields(input);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [result] = await connection.execute(
          `INSERT INTO products (name, short_name, \`desc\`, price, category_id, cover_image, images, detail_images, params, scissors_card_image, stock, reserved_stock, sales_count, warranty_months, has_spec, is_on_sale, is_recommend, allow_coupon, shipping_type, ship_deadline_days, shipping_promise, shipping_delay_reason, shipping_note, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [input.name, input.shortName, input.description, input.price, input.categoryId, input.coverImage, JSON.stringify(input.images), JSON.stringify(input.detailImages), JSON.stringify(input.params), input.scissorsCardImage, input.stock, input.warrantyMonths, input.hasSpec, input.isOnSale, input.isRecommend, input.allowCoupon, input.shippingType, input.shipDeadlineDays, input.shippingPromise, input.shippingDelayReason, input.shippingNote, input.sortOrder]
        );
        const id = Number(result.insertId);
        if (normalizedCatalog) await saveClassification(connection, id, input);
        for (const spec of input.specs) await connection.execute(
          `INSERT INTO product_specs (product_id, name, sku, image, shipping_type, ship_deadline_days, shipping_promise, shipping_delay_reason, shipping_note, card_image, price, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, spec.name, spec.sku, spec.image, spec.shippingType, spec.shipDeadlineDays, spec.shippingPromise, spec.shippingDelayReason, spec.shippingNote, spec.cardImage, spec.price, spec.sortOrder]
        );
        if (specInventory) await saveSpecInventory(connection, id, input.specs);
        await connection.commit(); return { id };
      } catch (cause) { await connection.rollback(); throw cause; } finally { connection.release(); }
    },
    async updateProduct(id, input) {
      if (normalizedCatalog) classificationInput(input, { required: true });
      input = normalizeOptionalWriteFields(input);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [result] = await connection.execute(
          `UPDATE products SET name=?, short_name=?, \`desc\`=?, price=?, category_id=?, cover_image=COALESCE(?,cover_image), images=?, detail_images=?, params=?, scissors_card_image=COALESCE(?,scissors_card_image), stock=?, warranty_months=?, has_spec=?, is_on_sale=?, is_recommend=?, allow_coupon=?, shipping_type=?, ship_deadline_days=?, shipping_promise=?, shipping_delay_reason=?, shipping_note=?, sort_order=? WHERE id=? AND deleted_at IS NULL`,
          [input.name, input.shortName, input.description, input.price, input.categoryId, input.coverImage, JSON.stringify(input.images), JSON.stringify(input.detailImages), JSON.stringify(input.params), input.scissorsCardImage, input.stock, input.warrantyMonths, input.hasSpec, input.isOnSale, input.isRecommend, input.allowCoupon, input.shippingType, input.shipDeadlineDays, input.shippingPromise, input.shippingDelayReason, input.shippingNote, input.sortOrder, id]
        );
        if (result.affectedRows !== 1) { await connection.rollback(); return false; }
        if (normalizedCatalog) await saveClassification(connection, id, input);
        await connection.execute('DELETE FROM product_specs WHERE product_id = ?', [id]);
        for (const spec of input.specs) await connection.execute(`INSERT INTO product_specs (product_id,name,sku,image,shipping_type,ship_deadline_days,shipping_promise,shipping_delay_reason,shipping_note,card_image,price,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, [id,spec.name,spec.sku,spec.image,spec.shippingType,spec.shipDeadlineDays,spec.shippingPromise,spec.shippingDelayReason,spec.shippingNote,spec.cardImage,spec.price,spec.sortOrder]);
        if (specInventory) await saveSpecInventory(connection, id, input.specs);
        await connection.commit(); return true;
      } catch (cause) { await connection.rollback(); throw cause; } finally { connection.release(); }
    },
    async getStructuredProductVariants(id) {
      const productId = integer(id); if (!productId) return null;
      const [products] = await pool.execute(normalizedCatalog
        ? `SELECT p.id, p.tool_subtype, p.display_size, p.steel_material${classification.select} FROM products p${classification.join} WHERE p.id = ? AND p.deleted_at IS NULL LIMIT 1`
        : 'SELECT id, series, tool_group, tool_subtype, display_size, steel_material FROM products WHERE id = ? AND deleted_at IS NULL LIMIT 1', [productId]);
      if (products.length !== 1) return null;
      const [[models], [colors], [skus]] = await Promise.all([
        pool.execute('SELECT id, name, sort_order FROM product_models WHERE product_id = ? ORDER BY sort_order ASC, id ASC', [productId]),
        pool.execute('SELECT id, name, swatch, sort_order FROM product_colors WHERE product_id = ? ORDER BY sort_order ASC, id ASC', [productId]),
        pool.execute('SELECT ps.id, ps.model_id, pm.name AS model_name, ps.color_id, pc.name AS color_name, ps.sku_code, ps.price_fen, ps.stock_available, ps.stock_frozen, ps.is_on_sale, ps.shipping_type, ps.ship_deadline_days, ps.shipping_promise, ps.sort_order FROM product_skus ps JOIN product_models pm ON pm.id = ps.model_id JOIN product_colors pc ON pc.id = ps.color_id WHERE ps.product_id = ? ORDER BY ps.sort_order ASC, ps.id ASC', [productId])
      ]);
      return { ...products[0], models, colors, skus };
    },
    async replaceStructuredProductVariants(id, input) {
      if (normalizedCatalog) classificationInput(input, { required: true });
      const productId = integer(id); if (!productId) return null;
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [products] = await connection.execute('SELECT id FROM products WHERE id = ? AND deleted_at IS NULL FOR UPDATE', [productId]);
        if (products.length !== 1) { await connection.rollback(); return null; }
        if (normalizedCatalog) await saveClassification(connection, productId, input);
        await connection.execute('UPDATE products SET series = ?, tool_group = ?, tool_subtype = ?, display_size = ?, steel_material = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?', [input.series, input.toolGroup, input.toolSubtype, input.displaySize, input.steelMaterial, productId]);
        for (const model of input.models) await connection.execute('INSERT INTO product_models (product_id, name, sort_order) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE sort_order = VALUES(sort_order)', [productId, model.name, model.sortOrder]);
        for (const color of input.colors) await connection.execute('INSERT INTO product_colors (product_id, name, swatch, sort_order) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE swatch = VALUES(swatch), sort_order = VALUES(sort_order)', [productId, color.name, color.swatch, color.sortOrder]);
        const [models] = await connection.execute('SELECT id, name FROM product_models WHERE product_id = ?', [productId]);
        const [colors] = await connection.execute('SELECT id, name FROM product_colors WHERE product_id = ?', [productId]);
        const modelIds = new Map(models.map((item) => [item.name, Number(item.id)]));
        const colorIds = new Map(colors.map((item) => [item.name, Number(item.id)]));
        for (const sku of input.skus) await connection.execute(
          `INSERT INTO product_skus (product_id, model_id, color_id, sku_code, price_fen, stock_available, stock_frozen, is_on_sale, shipping_type, ship_deadline_days, shipping_promise, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE model_id = VALUES(model_id), color_id = VALUES(color_id), price_fen = VALUES(price_fen), stock_available = VALUES(stock_available), is_on_sale = VALUES(is_on_sale), shipping_type = VALUES(shipping_type), ship_deadline_days = VALUES(ship_deadline_days), shipping_promise = VALUES(shipping_promise), sort_order = VALUES(sort_order)`,
          [productId, modelIds.get(sku.modelName), colorIds.get(sku.colorName), sku.skuCode, sku.priceFen, sku.stockAvailable, sku.isOnSale, sku.shippingType, sku.shipDeadlineDays, sku.shippingPromise, sku.sortOrder]
        );
        const skuCodes = input.skus.map((sku) => sku.skuCode);
        await connection.execute(`UPDATE product_skus SET is_on_sale = 0, updated_at = UTC_TIMESTAMP() WHERE product_id = ? AND sku_code NOT IN (${skuCodes.map(() => '?').join(',')})`, [productId, ...skuCodes]);
        const [summary] = await connection.execute('SELECT COALESCE(MIN(price_fen), 0) AS minimum_price_fen, COALESCE(SUM(stock_available), 0) AS available_stock FROM product_skus WHERE product_id = ? AND is_on_sale = 1', [productId]);
        await connection.execute('UPDATE products SET price = ?, stock = ?, has_spec = 1, updated_at = UTC_TIMESTAMP() WHERE id = ?', [Number(summary[0].minimum_price_fen) / 100, Number(summary[0].available_stock), productId]);
        await connection.commit();
        return this.getStructuredProductVariants(productId);
      } catch (cause) { await connection.rollback(); throw cause; } finally { connection.release(); }
    },
    async deleteProduct(id) {
      const [result] = await pool.execute('UPDATE products SET deleted_at = UTC_TIMESTAMP(), is_on_sale = 0 WHERE id = ? AND deleted_at IS NULL', [id]);
      return result.affectedRows === 1;
    }
  });
}
