// 当前请求使用服务器接口。保留的旧云开发分支不代表已接入；函数说明见docs/api-reference.md。
import { callCloudFunction, getTempFileUrlMap, uploadFileToCloud } from "../lib/cloudbase";
import { targetAdminCatalogModeEnabled, targetAdminOperationsModeEnabled, targetAdminRequest, targetAdminUploadImage, targetMediaIntentId } from "../lib/target-admin-auth";
import type {
  BannerRow,
  CategoryRow,
  OrderRow,
  OverviewStats,
  ProductRow,
  UserRow
} from "./types";

export interface PointsProductRow {
  id: number;
  product_id: number | null;
  points_price: number;
  cash_price: string;
  stock: number;
  stock_total: number;
  stock_available: number;
  stock_frozen: number;
  sales_count: number;
  is_on_sale: number;
  sort_order: number;
  min_member_level: number;
  support_mixed_pay: number;
  created_at?: string;
  updated_at?: string;
  name?: string;
  short_name?: string;
  desc?: string;
  cover_image?: string;
  raw_cover_image?: string;
  images?: string[] | string;
  raw_images?: string[];
  raw_detail_images?: string[];
  detail_images?: string[] | string;
  category_id?: number;
  specs?: PointsProductSpecRow[];
}

export interface PointsProductSpecRow {
  name: string;
  image?: string;
  raw_image?: string;
  points_price: number;
  cash_price: number;
  sku: string;
}

export interface PointsProductQuery {
  keyword?: string;
  status?: number;
  sku?: string;
  page?: number;
  pageSize?: number;
}

export interface AdminPointsProductListResult {
  list: PointsProductRow[];
  total: number;
}

export interface CreatePointsProductInput {
  id?: number;
  product_id?: number;
  name?: string;
  short_name?: string;
  desc?: string;
  cover_image?: string;
  images?: string[];
  detail_images?: string[];
  category_id?: number | null;
  points_price: number;
  cash_price: number;
  stock_total?: number;
  add_stock?: number;
  min_member_level: number;
  support_mixed_pay: number;
  is_on_sale: number;
  sort_order: number;
  specs?: Array<{
    name: string;
    image?: string;
    points_price: number;
    cash_price: number;
    sort_order?: number;
  }>;
}

export type { BannerRow, CategoryRow, OrderRow, OverviewStats, ProductRow, UserRow };

export type ScissorsAfterSaleRow = {
  id: number; request_no: string; sn: string; service_type: "repair" | "replacement"; status: string;
  issue_description: string; username?: string; phone?: string; recipient_name?: string;
  recipient_phone?: string; recipient_address_text?: string; service_address_text?: string;
  return_carrier?: string; return_tracking_no?: string; return_freight_amount?: string;
  outbound_carrier?: string; outbound_tracking_no?: string; freight_coupon_status?: string;
  freight_coupon_note?: string; seller_message?: string; created_at: string;
};
export type AfterSaleServiceAddress = { id?: number; label: string; contact: string; phone: string; province?: string; city?: string; district?: string; detail: string; is_enabled?: boolean; sort_order?: number };

/** 查询剪刀售后工单；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchScissorsAfterSales(query: { status?: string; keyword?: string; serviceType?: string } = {}): Promise<ScissorsAfterSaleRow[]> {
  if (targetAdminOperationsModeEnabled()) {
    const params = new URLSearchParams();
    if (query.status) params.set('status', query.status);
    if (query.keyword) params.set('keyword', query.keyword);
    if (query.serviceType) params.set('serviceType', query.serviceType);
    const data = await targetAdminRequest<{ list: ScissorsAfterSaleRow[] }>(`/api/v1/admin/after-sales?${params.toString()}`);
    return data.list;
  }
  const result = await callCloudFunction<CloudFunctionResponse<ScissorsAfterSaleRow[]>>("scissors", { action: "afterSaleAdminList", status: query.status || "", keyword: query.keyword || "", serviceType: query.serviceType || "" });
  return unwrapCloudResponse(result, "获取剪刀售后工单失败");
}

/** 查询售后服务地址列表；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchAfterSaleServiceAddresses(): Promise<AfterSaleServiceAddress[]> {
  if (targetAdminOperationsModeEnabled()) return targetAdminRequest<AfterSaleServiceAddress[]>('/api/v1/admin/after-sale-service-addresses');
  const result = await callCloudFunction<CloudFunctionResponse<AfterSaleServiceAddress[]>>("scissors", { action: "afterSaleServiceAddressList" });
  return unwrapCloudResponse(result, "获取售后收件地址失败");
}

/** 保存售后服务地址；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function saveAfterSaleServiceAddress(address: AfterSaleServiceAddress) {
  if (targetAdminOperationsModeEnabled()) {
    const path = address.id ? `/api/v1/admin/after-sale-service-addresses/${address.id}` : '/api/v1/admin/after-sale-service-addresses';
    return targetAdminRequest<{ id: number }>(path, { method: address.id ? 'PUT' : 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(address) });
  }
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number }>>("scissors", { action: "afterSaleServiceAddressSave", address });
  return unwrapCloudResponse(result, "保存售后收件地址失败");
}

/** 更新剪刀售后处理结果；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function updateScissorsAfterSale(payload: Record<string, unknown>) {
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number; status: string }>>("scissors", { action: "afterSaleAdminUpdate", ...payload });
  return unwrapCloudResponse(result, "更新售后工单失败");
}

/** 回复剪刀售后处理结果；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function replyScissorsAfterSale(id: number, content: string) {
  if (targetAdminOperationsModeEnabled()) return targetAdminRequest<{ id: number }>(`/api/v1/admin/after-sales/${id}/messages`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content }) });
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number }>>("scissors", { action: "afterSaleAdminReply", id, content });
  return unwrapCloudResponse(result, "发送售后留言失败");
}

export interface ProductQuery {
  series?: string;
  toolGroup?: string;
  keyword?: string;
  status?: number;
  categoryId?: number;
  lowStock?: number;
  sku?: string;
  shippingType?: string;
  page?: number;
  pageSize?: number;
}

export interface AdminProductListResult {
  list: ProductRow[];
  total: number;
}

export interface AdminOrderListResult {
  list: OrderRow[];
  total: number;
}

export interface WechatShippingSyncItem {
  id: number;
  success: boolean;
  skipped?: boolean;
  error?: string;
}

export interface WechatShippingSyncSummary {
  success: number;
  skipped: number;
  failed: number;
  list: WechatShippingSyncItem[];
}

export interface ShipOrdersResult {
  shipped: number;
  ids?: number[];
  wechatShipping?: WechatShippingSyncSummary;
}

export interface PointsOrderRow {
  id: number;
  order_no: string;
  user_id: number;
  product_name_snapshot: string;
  selected_spec_snapshot?: string | null;
  total_points: number;
  payable_cash: string;
  status: string;
  payment_status: string;
  logistics_company: string;
  logistics_no: string;
  pay_time: string | null;
  ship_time: string | null;
  created_at: string;
  updated_at: string;
  product_name?: string;
}

export interface PointsOrderDetail {
  order: {
    id: number;
    order_no: string;
    idempotency_key: string;
    user_id: number;
    _openid: string;
    points_product_id: number;
    product_id: number;
    product_name_snapshot: string;
    product_image_snapshot: string;
    selected_spec_snapshot: string;
    quantity: number;
    unit_points: number;
    total_points: number;
    unit_cash: string;
    total_cash: string;
    payable_cash: string;
    status: string;
    payment_status: string;
    payment_channel: string | null;
    pay_transaction_id: string | null;
    refund_transaction_id: string | null;
    receiver_name: string;
    receiver_phone: string;
    address_text: string;
    logistics_company: string;
    logistics_no: string;
    pay_time: string | null;
    ship_time: string | null;
    completed_at: string | null;
    cancelled_at: string | null;
    cancel_reason: string;
    remark: string | null;
    created_at: string;
    updated_at: string;
  };
  items: Array<{
    id: number;
    points_product_id: number;
    product_name: string;
    product_image: string | null;
    points_price: number;
    quantity: number;
    spec_text: string | null;
    sku: string | null;
    created_at: string;
  }>;
}

export interface AdminPointsOrderListResult {
  list: PointsOrderRow[];
  total: number;
}

export interface PointsOrderQuery {
  orderNo?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}

export interface RefundRow {
  id: number;
  order_id: number;
  order_no: string;
  user_id: number | null;
  request_type: string;
  reason: string;
  requested_amount: string;
  status: string;
  admin_note: string | null;
  pay_amount?: string;
  order_status?: string;
  created_at: string;
  updated_at: string;
}

export interface RefundQuery {
  orderNo?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}

export interface OrderItemRow {
  id: number;
  product_id: number;
  product_name: string;
  product_image: string | null;
  price: string;
  quantity: number;
  selected_color: string | null;
  selected_spec?: string | null;
  spec_text?: string | null;
  sku?: string | null;
}

export interface OrderAddressInfo {
  name: string;
  phone: string;
  province: string;
  city: string;
  district: string;
  detail: string;
}

export interface OrderDetailResult {
  order: OrderRow;
  items: OrderItemRow[];
  address: OrderAddressInfo | null;
  user: { id: number; username: string; phone: string; member_level: number; points: number } | null;
  coupon: { id: number; name: string; type: string; discount_value: string; min_amount: string } | null;
}

export interface AdminRefundListResult {
  list: RefundRow[];
  total: number;
}

export interface RefundDetailResult {
  refund: Record<string, unknown> | null;
  order: Record<string, unknown> | null;
  user: Record<string, unknown> | null;
  address: Record<string, unknown> | null;
  items: Record<string, unknown>[];
}

export interface RefundReviewInput {
  requestId: number;
  decision: "approve" | "reject";
  adminNote?: string;
}

export interface OrderQuery {
  orderNo?: string;
  status?: string;
  shippingType?: string;
  page?: number;
  pageSize?: number;
}

export interface UserQuery {
  username?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}

export interface AdminUserListResult {
  list: UserRow[];
  total: number;
}

export interface AdminUserDetailResult {
  user: Record<string, unknown> | null;
  orders: Record<string, unknown>[];
  addresses: Record<string, unknown>[];
  coupons: Record<string, unknown>[];
}

export interface CreateProductSpecInput {
  stock?: number;
  name: string;
  sku?: string;
  image?: string;
  card_image?: string;
  price?: number;
  sort_order: number;
  shipping_type?: "normal" | "presale" | "custom" | "delayed";
  ship_deadline_days?: number;
  shipping_promise?: string;
  shipping_delay_reason?: string;
  shipping_note?: string;
}

export interface CreateProductInput {
  id?: number;
  name: string;
  short_name?: string;
  desc?: string;
  price?: string | number;
  category_id?: number | null;
  cover_image?: string;
  images?: string[];
  detail_images?: string[];
  params?: Record<string, string>;
  detail?: string;
  core_material?: string;
  handle_material?: string;
  size?: string;
  weight?: number | null;
  warranty_period?: string;
  warranty_months?: number;
  scissors_card_image?: string;
  stock?: number;
  has_spec?: number;
  sort_order?: number;
  is_on_sale?: number;
  is_recommend?: number;
  allow_coupon?: number;
  shipping_type?: "normal" | "presale" | "custom" | "delayed";
  ship_deadline_days?: number;
  shipping_promise?: string;
  shipping_delay_reason?: string;
  shipping_note?: string;
  specs?: CreateProductSpecInput[];
}

export interface StructuredProductVariantInput {
  series?: string;
  toolGroup?: string;
  toolSubtype?: string;
  displaySize?: string;
  steelMaterial?: string;
  models: Array<{ id?: number; name: string; sortOrder?: number }>;
  colors: Array<{ id?: number; name: string; swatch?: string; sortOrder?: number }>;
  skus: Array<{
    id?: number; modelName: string; colorName: string; skuCode: string; priceFen: number; stockAvailable: number;
    isOnSale?: number; shippingType: "normal" | "presale" | "custom" | "delayed"; shipDeadlineDays: number;
    shippingPromise: string; sortOrder?: number;
  }>;
}

export interface StructuredProductVariantResult {
  id: number;
  series?: string | null;
  tool_group?: string | null;
  tool_subtype?: string | null;
  display_size?: string | null;
  steel_material?: string | null;
  models: Array<{ id: number; name: string; sort_order: number }>;
  colors: Array<{ id: number; name: string; swatch: string; sort_order: number }>;
  skus: Array<{ id: number; model_id: number; model_name: string; color_id: number; color_name: string; sku_code: string; price_fen: number; stock_available: number; stock_frozen: number; is_on_sale: number; shipping_type: string; ship_deadline_days: number; shipping_promise: string; sort_order: number }>;
}

type CloudFunctionResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
};

type CloudCategory = {
  id: number;
  parent_id?: number | null;
  name: string;
  icon?: string | null;
  image?: string | null;
  description?: string | null;
  level?: number;
  sort_order: number;
  is_show?: number;
  is_nav?: number;
  product_count?: number;
  status?: "active" | "disabled";
  created_at?: string | null;
  updated_at?: string | null;
};

function unwrapCloudResponse<T>(res: CloudFunctionResponse<T>, fallbackError: string): T {
  if (!res?.success) {
    throw new Error(res?.error || fallbackError);
  }
  return res.data as T;
}

/** 查询后台概览；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchOverview(): Promise<OverviewStats> {
  if (targetAdminCatalogModeEnabled()) return targetAdminRequest<OverviewStats>("/api/v1/admin/overview");
  const result = await callCloudFunction<CloudFunctionResponse<OverviewStats>>("admin-stats", {
    action: "overview"
  });
  return unwrapCloudResponse(result, "获取经营看板数据失败");
}

/** 查询商品列表，返回数组。 */
export async function fetchProducts(query: ProductQuery): Promise<ProductRow[]> {
  const result = await callCloudFunction<CloudFunctionResponse<ProductRow[]>>("product", {
    action: "list",
    keyword: (query.keyword || "").trim(),
    categoryId: query.categoryId,
    page: query.page || 1,
    pageSize: query.pageSize || 100
  });

  const rows = unwrapCloudResponse(result, "获取商品列表失败");
  if (typeof query.status === "number") {
    return rows.filter((item) => Number(item.is_on_sale) === query.status);
  }
  return rows;
}

/** 分页查询后台商品，返回list和total。 */
export async function fetchAdminProducts(query: ProductQuery): Promise<AdminProductListResult> {
  if (targetAdminCatalogModeEnabled()) { const p = new URLSearchParams(); Object.entries({ series: query.series, toolGroup: query.toolGroup, keyword: query.keyword?.trim(), categoryId: query.categoryId, status: query.status, lowStock: query.lowStock, sku: query.sku?.trim(), shippingType: query.shippingType, page: query.page || 1, pageSize: query.pageSize || 50 }).forEach(([k,v]) => { if (v !== undefined && v !== "") p.set(k, String(v)); }); return targetAdminRequest<AdminProductListResult>(`/api/v1/admin/products?${p}`); }
  if (query.series || query.toolGroup) throw new Error('旧商品函数不支持系列筛选，请使用目标目录 API');
  const result = await callCloudFunction<CloudFunctionResponse<AdminProductListResult>>("admin-product", {
    action: "list",
    keyword: (query.keyword || "").trim(),
    categoryId: query.categoryId,
    status: query.status,
    lowStock: query.lowStock,
    sku: (query.sku || "").trim(),
    shippingType: (query.shippingType || "").trim(),
    page: query.page || 1,
    pageSize: query.pageSize || 50
  });

  const data = unwrapCloudResponse(result, "获取后台商品列表失败");
  return {
    list: Array.isArray(data?.list) ? data.list : [],
    total: Number(data?.total || 0)
  };
}

/** 新增积分商品；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function createPointsProduct(payload: CreatePointsProductInput): Promise<{ id: number }> {
  if (targetAdminCatalogModeEnabled()) return targetAdminRequest<{ id: number }>('/api/v1/admin/points-products', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(targetPointsProductPayload(payload)) });
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number }>>("admin-points-product", {
    action: "add",
    ...payload
  });
  return unwrapCloudResponse(result, "创建积分商品失败");
}

/** 更新积分商品；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function updatePointsProduct(payload: CreatePointsProductInput): Promise<{ id: number }> {
  if (targetAdminCatalogModeEnabled()) {
    const id = Number(payload.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error('积分商品编号无效');
    return targetAdminRequest<{ id: number }>(`/api/v1/admin/points-products/${id}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(targetPointsProductPayload(payload)) });
  }
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number }>>("admin-points-product", {
    action: "update",
    ...payload
  });
  return unwrapCloudResponse(result, "更新积分商品失败");
}

/** 切换显示或上下架状态：积分商品；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function togglePointsProduct(id: number, is_on_sale: number): Promise<{ id: number }> {
  if (targetAdminCatalogModeEnabled()) return targetAdminRequest<{ id: number }>(`/api/v1/admin/points-products/${id}/on-sale`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ isOnSale: is_on_sale }) });
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number }>>("admin-points-product", {
    action: "toggle",
    id,
    is_on_sale
  });
  return unwrapCloudResponse(result, "更新积分商品状态失败");
}

/** 查询积分商品列表；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchAdminPointsProducts(query: PointsProductQuery): Promise<AdminPointsProductListResult> {
  if (targetAdminCatalogModeEnabled()) {
    const params = new URLSearchParams();
    Object.entries({ keyword: query.keyword?.trim(), status: query.status, page: query.page || 1, pageSize: query.pageSize || 50 }).forEach(([key, value]) => { if (value !== undefined && value !== '') params.set(key, String(value)); });
    const data = await targetAdminRequest<AdminPointsProductListResult>(`/api/v1/admin/points-products?${params}`);
    return { list: await Promise.all((data.list || []).map(normalizeTargetPointsProduct)), total: Number(data.total || 0) };
  }
  const result = await callCloudFunction<CloudFunctionResponse<AdminPointsProductListResult>>("admin-points-product", {
    action: "list",
    keyword: (query.keyword || "").trim(),
    status: query.status,
    sku: (query.sku || "").trim(),
    page: query.page || 1,
    pageSize: query.pageSize || 50
  });
  const data = unwrapCloudResponse(result, "获取后台积分商品列表失败");
  const list = Array.isArray(data?.list) ? data.list : [];
  const coverCloudIds = list
    .map((item) => String(item?.cover_image || "").trim())
    .filter((item) => item.startsWith("cloud://"));
  const coverUrlMap = coverCloudIds.length > 0 ? await resolveAdminFileUrls(coverCloudIds) : {};
  return {
    list: list.map((item) => {
      const rawCover = String(item?.cover_image || "").trim();
      return {
        ...item,
        cover_image: rawCover.startsWith("cloud://") ? coverUrlMap[rawCover] || rawCover : rawCover
      };
    }),
    total: Number(data?.total || 0)
  };
}

/** 查询积分商品详情；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchPointsProductDetail(id: number): Promise<PointsProductRow | undefined> {
  if (targetAdminCatalogModeEnabled()) return normalizeTargetPointsProduct(await targetAdminRequest<PointsProductRow>(`/api/v1/admin/points-products/${id}`));
  const result = await callCloudFunction<CloudFunctionResponse<PointsProductRow>>("admin-points-product", {
    action: "detail",
    id
  });
  const detail = unwrapCloudResponse(result, "获取积分商品详情失败");
  if (!detail) return undefined;

  const specs = Array.isArray(detail.specs) ? detail.specs : [];

  const specCloudIds = specs
    .map((item) => String(item?.image || "").trim())
    .filter((item) => item.startsWith("cloud://"));
  const coverRaw = String(detail.cover_image || "").trim();
  const images = Array.isArray(detail.images)
    ? (detail.images as string[])
    : typeof detail.images === "string"
      ? (() => {
          try {
            const parsed = JSON.parse(detail.images as string);
            return Array.isArray(parsed) ? parsed.map((item) => String(item || "")).filter(Boolean) : [];
          } catch {
            return detail.images ? [String(detail.images)] : [];
          }
        })()
      : [];
  const allCloudIds = [coverRaw, ...images, ...specCloudIds]
    .filter((item) => item.startsWith("cloud://"));
  const urlMap = allCloudIds.length > 0 ? await resolveAdminFileUrls(allCloudIds) : {};
  const toUrl = (raw: string) => (raw.startsWith("cloud://") ? urlMap[raw] || raw : raw);

  return {
    ...detail,
    raw_cover_image: coverRaw,
    cover_image: toUrl(coverRaw),
    raw_images: images,
    images: images.map(toUrl),
    specs: specs.map((item) => {
      const raw = String(item?.image || "").trim();
      return {
        ...item,
        image: toUrl(raw),
        raw_image: raw
      };
    })
  };
}

/** 查询普通订单列表；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchOrders(query: OrderQuery): Promise<AdminOrderListResult> {
  if (targetAdminOperationsModeEnabled()) {
    const params = new URLSearchParams();
    Object.entries({ type: 'goods', keyword: query.orderNo?.trim(), status: query.status?.trim(), page: query.page || 1, pageSize: query.pageSize || 20 }).forEach(([key, value]) => { if (value !== undefined && value !== '') params.set(key, String(value)); });
    return targetAdminRequest<AdminOrderListResult>(`/api/v1/admin/orders?${params}`);
  }
  const result = await callCloudFunction<CloudFunctionResponse<AdminOrderListResult>>("admin-order", {
    action: "list",
    orderNo: (query.orderNo || "").trim(),
    status: (query.status || "").trim(),
    shippingType: (query.shippingType || "").trim(),
    page: query.page || 1,
    pageSize: query.pageSize || 20
  });
  const data = unwrapCloudResponse(result, "获取订单列表失败");
  return {
    list: Array.isArray(data?.list) ? data.list : [],
    total: Number(data?.total || 0)
  };
}

/** 查询普通订单详情；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchOrderById(id: string): Promise<OrderDetailResult | undefined> {
  const orderId = Number(id);
  if (!Number.isFinite(orderId) || orderId <= 0) return undefined;
  if (targetAdminOperationsModeEnabled()) {
    const data = await targetAdminRequest<Record<string, unknown>>(`/api/v1/admin/orders/${orderId}?type=goods`);
    const items = Array.isArray(data.items) ? data.items.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object').map((item) => ({ id: Number(item.id || 0), product_id: Number(item.product_id || 0), product_name: String(item.product_name || ''), product_image: typeof item.product_image === 'string' ? item.product_image : null, price: String(item.price || '0'), quantity: Number(item.quantity || 0), selected_color: typeof item.selected_color === 'string' ? item.selected_color : null, selected_spec: typeof item.selected_spec === 'string' ? item.selected_spec : null, spec_text: typeof item.spec_text === 'string' ? item.spec_text : null, sku: typeof item.sku === 'string' ? item.sku : null })) : [];
    const addressSource = data.address && typeof data.address === 'object' ? data.address as Record<string, unknown> : null;
    const address = addressSource ? { name: String(addressSource.name || ''), phone: String(addressSource.phone || ''), province: String(addressSource.province || ''), city: String(addressSource.city || ''), district: String(addressSource.district || ''), detail: String(addressSource.detail || '') } : null;
    const order: OrderRow = { id: Number(data.id || 0), order_no: String(data.order_no || ''), user_id: Number(data.user_id || 0), _openid: typeof data._openid === 'string' ? data._openid : undefined, total_amount: String(data.total_amount || '0'), freight: String(data.freight || '0'), discount_amount: String(data.discount_amount || '0'), coupon_amount: String(data.coupon_amount || '0'), points_amount: String(data.points_amount || '0'), pay_amount: String(data.pay_amount || '0'), status: String(data.status || 'pending_payment') as OrderRow['status'], pay_type: typeof data.pay_type === 'string' ? data.pay_type : null, pay_time: typeof data.pay_time === 'string' ? data.pay_time : null, pay_transaction_id: typeof data.pay_transaction_id === 'string' ? data.pay_transaction_id : null, logistics_company: typeof data.logistics_company === 'string' ? data.logistics_company : null, logistics_no: typeof data.logistics_no === 'string' ? data.logistics_no : null, ship_time: typeof data.ship_time === 'string' ? data.ship_time : null, receive_time: typeof data.receive_time === 'string' ? data.receive_time : null, buyer_message: typeof data.buyer_message === 'string' ? data.buyer_message : null, used_coupon_id: Number(data.used_coupon_id || 0) || null, used_points: Number(data.used_points || 0), need_invoice: Number(data.need_invoice || 0), invoice_title: typeof data.invoice_title === 'string' ? data.invoice_title : null, cancel_time: typeof data.cancel_time === 'string' ? data.cancel_time : null, complete_time: typeof data.complete_time === 'string' ? data.complete_time : null, created_at: String(data.created_at || ''), updated_at: String(data.updated_at || '') };
    const username = typeof data.customer_name === 'string' ? data.customer_name : '';
    const phone = typeof data.customer_phone === 'string' ? data.customer_phone : '';
    return { order, items, address, user: username || phone ? { id: order.user_id, username, phone, member_level: 0, points: 0 } : null, coupon: null };
  }
  const result = await callCloudFunction<CloudFunctionResponse<OrderDetailResult>>("admin-order", {
    action: "detail",
    id: orderId
  });
  return unwrapCloudResponse(result, "获取订单详情失败");
}

/** 查询积分订单列表；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchPointsOrders(query: PointsOrderQuery): Promise<AdminPointsOrderListResult> {
  if (targetAdminOperationsModeEnabled()) {
    const params = new URLSearchParams();
    Object.entries({ type: 'points', keyword: query.orderNo?.trim(), status: query.status?.trim(), page: query.page || 1, pageSize: query.pageSize || 50 }).forEach(([key, value]) => { if (value !== undefined && value !== '') params.set(key, String(value)); });
    const data = await targetAdminRequest<{ list: PointsOrderRow[]; total: number }>(`/api/v1/admin/orders?${params}`);
    return { list: data.list || [], total: Number(data.total || 0) };
  }
  const result = await callCloudFunction<CloudFunctionResponse<AdminPointsOrderListResult>>("admin-order", {
    action: "pointsList",
    orderNo: (query.orderNo || "").trim(),
    status: (query.status || "").trim(),
    page: query.page || 1,
    pageSize: query.pageSize || 50
  });
  const data = unwrapCloudResponse(result, "获取积分订单列表失败");
  return {
    list: Array.isArray(data?.list) ? data.list : [],
    total: Number(data?.total || 0)
  };
}

/** 查询积分订单详情；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchPointsOrderDetail(id: number): Promise<PointsOrderDetail | undefined> {
  if (targetAdminOperationsModeEnabled()) {
    const data = await targetAdminRequest<Record<string, unknown>>(`/api/v1/admin/orders/${id}?type=points`);
    const items = Array.isArray(data.items) ? data.items.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object').map((item) => ({ id: Number(item.id || 0), points_product_id: Number(item.points_product_id || 0), product_name: String(item.product_name || ''), product_image: typeof item.product_image === 'string' ? item.product_image : null, points_price: Number(item.points_price || 0), quantity: Number(item.quantity || 0), spec_text: typeof item.spec_text === 'string' ? item.spec_text : null, sku: typeof item.sku === 'string' ? item.sku : null, created_at: String(item.created_at || '') })) : [];
    const order: PointsOrderDetail['order'] = { id: Number(data.id || 0), order_no: String(data.order_no || ''), idempotency_key: String(data.idempotency_key || ''), user_id: Number(data.user_id || 0), _openid: String(data._openid || ''), points_product_id: Number(data.points_product_id || 0), product_id: Number(data.product_id || 0), product_name_snapshot: String(data.product_name_snapshot || ''), product_image_snapshot: String(data.product_image_snapshot || ''), selected_spec_snapshot: String(data.selected_spec_snapshot || ''), quantity: Number(data.quantity || 0), unit_points: Number(data.unit_points || 0), total_points: Number(data.total_points || 0), unit_cash: String(data.unit_cash || '0'), total_cash: String(data.total_cash || '0'), payable_cash: String(data.payable_cash || '0'), status: String(data.status || 'pending_payment'), payment_status: String(data.payment_status || 'pending'), payment_channel: typeof data.payment_channel === 'string' ? data.payment_channel : null, pay_transaction_id: typeof data.pay_transaction_id === 'string' ? data.pay_transaction_id : null, refund_transaction_id: typeof data.refund_transaction_id === 'string' ? data.refund_transaction_id : null, receiver_name: String(data.receiver_name || ''), receiver_phone: String(data.receiver_phone || ''), address_text: String(data.address_text || ''), logistics_company: String(data.logistics_company || ''), logistics_no: String(data.logistics_no || ''), pay_time: typeof data.pay_time === 'string' ? data.pay_time : null, ship_time: typeof data.ship_time === 'string' ? data.ship_time : null, completed_at: typeof data.completed_at === 'string' ? data.completed_at : null, cancelled_at: typeof data.cancelled_at === 'string' ? data.cancelled_at : null, cancel_reason: String(data.cancel_reason || ''), remark: typeof data.remark === 'string' ? data.remark : null, created_at: String(data.created_at || ''), updated_at: String(data.updated_at || '') };
    return { order, items };
  }
  const result = await callCloudFunction<CloudFunctionResponse<PointsOrderDetail>>("admin-order", {
    action: "pointsDetail",
    id
  });
  return unwrapCloudResponse(result, "获取积分订单详情失败");
}

export interface PendingShipRow {
  id: number;
  order_no: string;
  user_id: number;
  total_amount: string;
  pay_amount: string;
  logistics_company: string | null;
  logistics_no: string | null;
  shipping_type?: string;
  ship_deadline_days?: number;
  shipping_promise?: string | null;
  expected_ship_time?: string | null;
  delay_shipping_reason?: string | null;
  delay_shipping_note?: string | null;
  created_at: string;
  addr_name?: string;
  addr_phone?: string;
  addr_province?: string;
  addr_city?: string;
  addr_district?: string;
  addr_detail?: string;
}

export interface PendingShipQuery {
  orderNo?: string;
  shippingType?: string;
  createdStart?: string;
  createdEnd?: string;
  page?: number;
  pageSize?: number;
}

/** 查询待发货订单；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchPendingShipOrders(query: PendingShipQuery = {}): Promise<PendingShipRow[]> {
  const result = await callCloudFunction<CloudFunctionResponse<{ list: PendingShipRow[]; total: number }>>("admin-order", {
    action: "pendingShip",
    orderNo: (query.orderNo || "").trim(),
    shippingType: (query.shippingType || "").trim(),
    createdStart: (query.createdStart || "").trim(),
    createdEnd: (query.createdEnd || "").trim(),
    page: query.page || 1,
    pageSize: query.pageSize || 200
  });
  const data = unwrapCloudResponse(result, "获取待发货订单失败");
  return Array.isArray(data?.list) ? data.list : [];
}

export type ShippingAddressInput = Pick<
  PendingShipRow,
  "addr_name" | "addr_phone" | "addr_province" | "addr_city" | "addr_district" | "addr_detail"
>;

/** 更新订单收货地址；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function updateOrderShippingAddress(
  id: number,
  address: ShippingAddressInput
): Promise<ShippingAddressInput & { id: number }> {
  const result = await callCloudFunction<CloudFunctionResponse<ShippingAddressInput & { id: number }>>("admin-order", {
    action: "updateShippingAddress",
    id,
    name: (address.addr_name || "").trim(),
    phone: (address.addr_phone || "").trim(),
    province: (address.addr_province || "").trim(),
    city: (address.addr_city || "").trim(),
    district: (address.addr_district || "").trim(),
    detail: (address.addr_detail || "").trim()
  });
  return unwrapCloudResponse(result, "修改收货地址失败");
}

/** 提交一批订单的物流公司和单号；可能影响真实发货，不用于普通演示。 */
export async function shipOrders(ids: number[], logisticsCompany: string, logisticsNo: string): Promise<ShipOrdersResult> {
  if (targetAdminOperationsModeEnabled()) {
    if (ids.length !== 1) throw new Error('目标模式暂只支持在订单详情中逐单手动发货');
    await targetAdminRequest<{ id: number }>(`/api/v1/admin/orders/${ids[0]}/shipment?type=goods`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ logisticsCompany, logisticsNo }) });
    return { shipped: 1, ids };
  }
  const result = await callCloudFunction<CloudFunctionResponse<ShipOrdersResult>>("admin-order", {
    action: "ship",
    ids,
    logistics_company: logisticsCompany,
    logistics_no: logisticsNo
  });
  return unwrapCloudResponse(result, "发货失败");
}

/** 重试某个订单的微信发货信息同步，返回同步结果。 */
export async function retryWechatShipping(orderId: number): Promise<WechatShippingSyncItem> {
  const result = await callCloudFunction<CloudFunctionResponse<WechatShippingSyncItem>>("admin-order", {
    action: "retryWechatShipping",
    id: orderId
  });
  return unwrapCloudResponse(result, "同步微信发货信息失败");
}

/** 更新订单延迟发货说明，具体原因和期限字段见payload类型。 */
export async function delayOrderShipping(payload: {
  id: number;
  expected_ship_time: string;
  delay_shipping_reason?: string;
  delay_shipping_note?: string;
  sync_wechat_special_report?: boolean;
  wechat_special_report_type?: number;
}): Promise<{
  id: number;
  expected_ship_time: string;
  delay_shipping_reason: string;
  delay_shipping_note: string;
  wechatSpecialReport?: {
    success: boolean;
    skipped?: boolean;
    error?: string;
  } | null;
}> {
  const result = await callCloudFunction<CloudFunctionResponse<{
    id: number;
    expected_ship_time: string;
    delay_shipping_reason: string;
    delay_shipping_note: string;
    wechatSpecialReport?: {
      success: boolean;
      skipped?: boolean;
      error?: string;
    } | null;
  }>>("admin-order", {
    action: "delayShip",
    ...payload
  });
  return unwrapCloudResponse(result, "调整发货时间失败");
}

/** 查询退款申请列表；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchAdminRefunds(query: RefundQuery): Promise<AdminRefundListResult> {
  if (targetAdminOperationsModeEnabled()) {
    const params = new URLSearchParams();
    if (query.status) params.set('status', query.status);
    const keyword = String(query.orderNo || '').trim();
    if (keyword) params.set('keyword', keyword);
    params.set('page', String(query.page || 1));
    params.set('pageSize', String(query.pageSize || 20));
    return targetAdminRequest<AdminRefundListResult>(`/api/v1/admin/refund-requests?${params}`);
  }
  const result = await callCloudFunction<CloudFunctionResponse<AdminRefundListResult>>("admin-order", {
    action: "refundList",
    orderNo: (query.orderNo || "").trim(),
    status: (query.status || "").trim(),
    page: query.page || 1,
    pageSize: query.pageSize || 20
  });
  const data = unwrapCloudResponse(result, "获取退款列表失败");
  return {
    list: Array.isArray(data?.list) ? data.list : [],
    total: Number(data?.total || 0)
  };
}

/** 查询待审核退款数量；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchPendingRefundCount(): Promise<number> {
  if (targetAdminOperationsModeEnabled()) return (await targetAdminRequest<AdminRefundListResult>('/api/v1/admin/refund-requests?status=pending_review&page=1&pageSize=1')).total || 0;
  const result = await callCloudFunction<CloudFunctionResponse<AdminRefundListResult>>("admin-order", {
    action: "refundList",
    orderNo: "",
    status: "pending_review",
    page: 1,
    pageSize: 1
  });
  const data = unwrapCloudResponse(result, "获取待审核退款数量失败");
  return Number(data?.total || 0);
}

/** 查询退款申请详情；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchAdminRefundDetail(requestId: number): Promise<RefundDetailResult> {
  if (targetAdminOperationsModeEnabled()) {
    return targetAdminRequest<RefundDetailResult>(`/api/v1/admin/refund-requests/${requestId}`);
  }
  const result = await callCloudFunction<CloudFunctionResponse<RefundDetailResult>>("admin-order", {
    action: "refundDetail",
    requestId
  });
  const data = unwrapCloudResponse(result, "获取退款详情失败");
  return {
    refund: data?.refund || null,
    order: data?.order || null,
    user: data?.user || null,
    address: data?.address || null,
    items: Array.isArray(data?.items) ? data.items : []
  };
}

/** 提交同意或拒绝审核；审核通过不等于退款到账。 */
export async function reviewAdminRefund(payload: RefundReviewInput): Promise<{ requestId: number; decision: string }> {
  if (targetAdminOperationsModeEnabled()) return targetAdminRequest<{ requestId: number; decision: string }>(`/api/v1/admin/refund-requests/${payload.requestId}/decision`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ decision: payload.decision, adminNote: payload.adminNote || '' }) });
  const result = await callCloudFunction<CloudFunctionResponse<{ requestId: number; decision: string }>>("admin-order", {
    action: "refundReview",
    ...payload
  });
  return unwrapCloudResponse(result, "退款审核操作失败");
}

/** 查询用户列表；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchUsers(query: UserQuery): Promise<UserRow[]> {
  const result = await callCloudFunction<CloudFunctionResponse<AdminUserListResult>>("admin-user", {
    action: "list",
    username: (query.username || "").trim(),
    status: (query.status || "").trim(),
    page: query.page || 1,
    pageSize: query.pageSize || 50
  });
  const data = unwrapCloudResponse(result, "获取用户列表失败");
  return Array.isArray(data?.list) ? data.list : [];
}

/** 查询带总数的用户列表；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchUsersWithTotal(query: UserQuery): Promise<AdminUserListResult> {
  if (targetAdminOperationsModeEnabled()) { const p = new URLSearchParams(); Object.entries({ keyword: query.username?.trim(), status: query.status, page: query.page || 1, pageSize: query.pageSize || 50 }).forEach(([key, value]) => { if (value !== undefined && value !== "") p.set(key, String(value)); }); return targetAdminRequest<AdminUserListResult>(`/api/v1/admin/users?${p}`); }
  const result = await callCloudFunction<CloudFunctionResponse<AdminUserListResult>>("admin-user", {
    action: "list",
    username: (query.username || "").trim(),
    status: (query.status || "").trim(),
    page: query.page || 1,
    pageSize: query.pageSize || 50
  });
  const data = unwrapCloudResponse(result, "获取用户列表失败");
  return {
    list: Array.isArray(data?.list) ? data.list : [],
    total: Number(data?.total || 0)
  };
}

/** 查询后台用户详情；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchAdminUserDetail(id: number): Promise<AdminUserDetailResult> {
  if (targetAdminOperationsModeEnabled()) { const data = await targetAdminRequest<{ user: Record<string, unknown> | null; addresses: Record<string, unknown>[] }>(`/api/v1/admin/users/${id}`); return { user: data.user || null, addresses: Array.isArray(data.addresses) ? data.addresses : [], orders: [], coupons: [] }; }
  const result = await callCloudFunction<CloudFunctionResponse<AdminUserDetailResult>>("admin-user", {
    action: "detail",
    id
  });
  const data = unwrapCloudResponse(result, "获取用户详情失败");
  return {
    user: data?.user || null,
    orders: Array.isArray(data?.orders) ? data.orders : [],
    addresses: Array.isArray(data?.addresses) ? data.addresses : [],
    coupons: Array.isArray(data?.coupons) ? data.coupons : []
  };
}

/** 更新用户资料；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function updateAdminUser(payload: {
  id: number;
  username: string;
  phone?: string;
  status: string;
  member_level: number;
  points: number;
}): Promise<{ id: number }> {
  if (targetAdminOperationsModeEnabled()) throw new Error("用户积分、等级和状态变更将与支付阶段一并迁移，当前仅支持查看用户资料");
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number }>>("admin-user", {
    action: "update",
    ...payload
  });
  return unwrapCloudResponse(result, "更新用户失败");
}

/** 查询分类列表；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchCategories(): Promise<CategoryRow[]> {
  if (targetAdminCatalogModeEnabled()) {
    const { list } = await fetchAdminCategories({ is_show: 1 });
    return list.sort((a, b) => a.sort_order - b.sort_order);
  }
  const result = await callCloudFunction<CloudFunctionResponse<CloudCategory[]>>("category", {
    action: "list"
  });
  const rows = unwrapCloudResponse(result, "获取分类失败");
  return rows
    .map((item) => ({
      id: Number(item.id),
      name: item.name,
      parent_id: item.parent_id == null ? null : Number(item.parent_id),
      level: Number(item.level || 1),
      is_show: item.is_show,
      sort_order: Number(item.sort_order || 0),
      status: item.status || "active"
    }))
    .sort((a, b) => a.sort_order - b.sort_order);
}

export interface CategoryQuery {
  keyword?: string;
  is_show?: number | "";
}

export interface CategoryInput {
  level?: number;
  id?: number;
  parent_id?: number | null;
  name: string;
  icon?: string;
  image?: string;
  description?: string;
  sort_order?: number;
  is_show?: number;
  is_nav?: number;
}

export interface AdminCategoryListResult {
  list: CategoryRow[];
  total: number;
}

function normalizeAdminCategory(item: CloudCategory): CategoryRow {
  const isShow = Number(item.is_show ?? (item.status === "disabled" ? 0 : 1));
  return {
    id: Number(item.id),
    parent_id: item.parent_id == null ? null : Number(item.parent_id),
    name: item.name,
    icon: item.icon || "",
    image: item.image || "",
    description: item.description || "",
    level: Number(item.level || 1),
    sort_order: Number(item.sort_order || 0),
    is_show: isShow,
    is_nav: Number(item.is_nav || 0),
    product_count: Number(item.product_count || 0),
    status: isShow === 1 ? "active" : "disabled",
    created_at: item.created_at || null,
    updated_at: item.updated_at || null
  };
}

/** 查询分类列表；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchAdminCategories(query: CategoryQuery = {}): Promise<AdminCategoryListResult> {
  if (targetAdminCatalogModeEnabled()) {
    const p = new URLSearchParams();
    if (query.keyword?.trim()) p.set("keyword", query.keyword.trim());
    if (query.is_show !== undefined && query.is_show !== "") p.set("isShow", String(query.is_show));
    p.set("pageSize", "100");
    const list: CategoryRow[] = [];
    let total = 0;
    for (let page = 1; page <= 100; page++) {
      p.set("page", String(page));
      const result = await targetAdminRequest<AdminCategoryListResult>(`/api/v1/admin/categories?${p}`);
      list.push(...result.list.map(normalizeAdminCategory));
      total = Number(result.total);
      if (list.length >= total || result.list.length < 100) return { list, total };
    }
    throw new Error("分类数量超出加载范围，请缩小查询范围");
  }
  const result = await callCloudFunction<CloudFunctionResponse<{ list: CloudCategory[]; total: number }>>(
    "admin-category",
    {
      action: "list",
      keyword: query.keyword?.trim() || undefined,
      is_show: query.is_show === "" ? undefined : query.is_show
    }
  );
  const data = unwrapCloudResponse(result, "获取分类列表失败");
  return {
    list: (data.list || []).map(normalizeAdminCategory),
    total: Number(data.total || 0)
  };
}

/** 新增分类；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function createAdminCategory(payload: CategoryInput): Promise<{ id: number }> {
  if (targetAdminCatalogModeEnabled()) {
    const media = (value: string | undefined) => {
      if (value === undefined) return undefined;
      if (!value) return null;
      const intentId = targetMediaIntentId(value);
      if (!intentId) throw new Error("分类图片需重新上传后再保存");
      return { intentId };
    };
    return targetAdminRequest<{ id: number }>("/api/v1/admin/categories", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: payload.name, parentId: payload.parent_id ?? null, level: payload.level ?? (payload.parent_id ? 2 : 1), description: payload.description, sortOrder: payload.sort_order, isShow: payload.is_show, isNav: payload.is_nav, icon: media(payload.icon), image: media(payload.image) }) });
  }
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number }>>("admin-category", {
    action: "create",
    ...payload
  });
  return unwrapCloudResponse(result, "新增分类失败");
}

/** 更新分类；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function updateAdminCategory(payload: CategoryInput): Promise<{ id: number }> {
  if (targetAdminCatalogModeEnabled()) {
    if (!payload.id) throw new Error("缺少分类 ID");
    const media = (value: string | undefined) => {
      if (!value) return null;
      const intentId = targetMediaIntentId(value);
      if (intentId) return { intentId };
      if (value.startsWith("catalog/categories/")) return { existingObjectKey: value };
      throw new Error("分类图片需重新上传后再保存");
    };
    return targetAdminRequest<{ id: number }>(`/api/v1/admin/categories/${payload.id}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: payload.name, parentId: payload.parent_id ?? null, level: payload.level ?? (payload.parent_id ? 2 : 1), description: payload.description, sortOrder: payload.sort_order, isShow: payload.is_show, isNav: payload.is_nav, icon: media(payload.icon), image: media(payload.image) }) });
  }
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number }>>("admin-category", {
    action: "update",
    ...payload
  });
  return unwrapCloudResponse(result, "更新分类失败");
}

/** 切换显示或上下架状态：分类；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function toggleAdminCategory(id: number, is_show: number): Promise<{ id: number; is_show: number }> {
  if (targetAdminCatalogModeEnabled()) {
    const { list } = await targetAdminRequest<AdminCategoryListResult>("/api/v1/admin/categories?pageSize=100");
    const category = list.find((item) => item.id === id);
    if (!category) throw new Error("分类不存在");
    await updateAdminCategory({ id, name: category.name, parent_id: category.parent_id, description: category.description || "", sort_order: category.sort_order, is_show, is_nav: category.is_nav || 0 });
    return { id, is_show };
  }
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number; is_show: number }>>("admin-category", {
    action: "toggle",
    id,
    is_show
  });
  return unwrapCloudResponse(result, "切换分类状态失败");
}

/** 删除分类；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function deleteAdminCategory(id: number): Promise<{ id: number }> {
  if (targetAdminCatalogModeEnabled()) return targetAdminRequest<{ id: number }>(`/api/v1/admin/categories/${id}`, { method: "DELETE" });
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number }>>("admin-category", {
    action: "delete",
    id
  });
  return unwrapCloudResponse(result, "删除分类失败");
}

export interface AdminCouponRow {
  id: number;
  name: string;
  desc: string | null;
  type: "fixed" | "percent";
  value: string;
  min_amount: string;
  total_count: number;
  remain_count: number;
  status: "active" | "pending" | "paused" | "expired";
  stackable: number;
  start_time: string;
  expire_time: string;
  created_at?: string | null;
  updated_at?: string | null;
  issued_count: number;
  used_count: number;
}

export interface AdminCouponListResult {
  list: AdminCouponRow[];
  total: number;
}

export interface AdminCouponQuery {
  keyword?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}

export type CouponTargetType = "all_active" | "phones" | "openids" | "none";

export interface CouponTargetSample {
  id: number;
  username: string | null;
  phone: string | null;
  openid: string | null;
}

export interface CouponTargetPreviewResult {
  targetType: CouponTargetType;
  total: number;
  missing: string[];
  samples: CouponTargetSample[];
}

export interface PreviewCouponTargetsInput {
  targetType: CouponTargetType;
  phones?: string[];
  openids?: string[];
}

export interface IssueCouponInput {
  name: string;
  desc?: string;
  type?: "fixed" | "percent";
  value: number;
  min_amount: number;
  start_time?: string;
  expire_time: string;
  usage_note?: string;
  per_user_limit?: number;
  stackable?: number;
  targetType: CouponTargetType;
  phones?: string[];
  openids?: string[];
}

export interface CouponRuleRow {
  id: number;
  trigger_event: string;
  coupon_id: number;
  coupon_name?: string;
  coupon_type?: string;
  coupon_value?: number;
  coupon_min_amount?: number;
  per_user_limit: number;
  min_member_level: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface CouponRuleInput {
  id?: number;
  trigger_event: string;
  coupon_id: number;
  per_user_limit?: number;
  min_member_level?: number;
  is_active?: number;
}

export interface CouponIssueResult {
  couponId: number;
  couponName: string;
  issuedCount: number;
  skippedNoOpenid: number;
  missing: string[];
}

export type GiftCardType = "points" | "coupon" | "product" | "combo";
export type GiftCardStatus = "unused" | "redeemed" | "disabled" | "expired";

export interface GiftBenefitInput {
  type: Exclude<GiftCardType, "combo">;
  title?: string;
  points?: number;
  couponId?: number;
  productId?: number;
  quantity?: number;
  selectedSpecName?: string;
}

export interface GiftCardPayload {
  gifts?: GiftBenefitInput[];
  title?: string;
  points?: number;
  couponId?: number;
  productId?: number;
  quantity?: number;
  selectedSpecName?: string;
}

export interface GiftCardRow {
  id: number;
  code: string;
  title: string;
  gift_type: GiftCardType;
  gift_payload: GiftCardPayload;
  status: GiftCardStatus;
  batch_no: string;
  redeemed_by: string | null;
  redeemed_record_id: number | null;
  redeemed_at: string | null;
  expire_time: string | null;
  admin_note: string;
  created_at: string;
  updated_at: string;
  redeemed_username?: string | null;
  redeemed_phone?: string | null;
}

export interface GiftRedeemRecordRow {
  id: number;
  gift_card_id: number;
  code: string;
  user_id: number | null;
  _openid: string;
  gift_type: GiftCardType;
  gift_title: string;
  gift_snapshot: GiftCardPayload;
  redeem_status: string;
  fulfillment_status: "fulfilled" | "pending_address" | string;
  order_id: number | null;
  order_no: string | null;
  user_coupon_id: number | null;
  points_change: number;
  fail_reason: string;
  batch_no?: string | null;
  username?: string | null;
  phone?: string | null;
  created_at: string;
  updated_at: string;
}

export interface GiftCardOptionCoupon {
  id: number;
  name: string;
  type: string;
  value: string;
  min_amount: string;
  remain_count: number;
  status: string;
  expire_time: string;
  available: boolean;
}

export interface GiftCardOptionProduct {
  id: number;
  name: string;
  stock: number;
  reserved_stock: number;
  stock_available: number;
  is_on_sale: number;
  cover_image?: string | null;
  available: boolean;
}

export interface GiftCardListResult {
  list: GiftCardRow[];
  total: number;
}

export interface GiftRecordListResult {
  list: GiftRedeemRecordRow[];
  total: number;
}

export interface GiftCardOptionsResult {
  coupons: GiftCardOptionCoupon[];
  products: GiftCardOptionProduct[];
}

export interface GiftCardQuery {
  keyword?: string;
  status?: string;
  giftType?: string;
  batchNo?: string;
  page?: number;
  pageSize?: number;
}

export interface GiftRecordQuery {
  keyword?: string;
  fulfillmentStatus?: string;
  page?: number;
  pageSize?: number;
}

export interface SaveGiftCardInput {
  code: string;
  title: string;
  gift_type: GiftCardType;
  gift_payload: GiftCardPayload;
  batch_no?: string;
  expire_time?: string;
  admin_note?: string;
}

export interface ImportGiftCardsInput extends Omit<SaveGiftCardInput, "code"> {
  codesText?: string;
  codes?: string[];
}

/** 查询礼品卡列表；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchGiftCards(query: GiftCardQuery): Promise<GiftCardListResult> {
  const result = await callCloudFunction<CloudFunctionResponse<GiftCardListResult>>("giftCard", {
    action: "adminList",
    keyword: (query.keyword || "").trim(),
    status: (query.status || "").trim(),
    giftType: (query.giftType || "").trim(),
    batchNo: (query.batchNo || "").trim(),
    page: query.page || 1,
    pageSize: query.pageSize || 20
  });
  const data = unwrapCloudResponse(result, "获取礼品卡列表失败");
  return {
    list: Array.isArray(data?.list) ? data.list : [],
    total: Number(data?.total || 0)
  };
}

/** 查询礼品卡兑换记录；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchGiftRecords(query: GiftRecordQuery): Promise<GiftRecordListResult> {
  const result = await callCloudFunction<CloudFunctionResponse<GiftRecordListResult>>("giftCard", {
    action: "adminRecords",
    keyword: (query.keyword || "").trim(),
    fulfillmentStatus: (query.fulfillmentStatus || "").trim(),
    page: query.page || 1,
    pageSize: query.pageSize || 20
  });
  const data = unwrapCloudResponse(result, "获取兑换记录失败");
  return {
    list: Array.isArray(data?.list) ? data.list : [],
    total: Number(data?.total || 0)
  };
}

/** 查询礼品卡表单选项；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchGiftCardOptions(): Promise<GiftCardOptionsResult> {
  let data: GiftCardOptionsResult;
  try {
    const result = await callCloudFunction<CloudFunctionResponse<GiftCardOptionsResult>>("giftCard", {
      action: "adminOptions"
    });
    data = unwrapCloudResponse(result, "获取权益选项失败");
  } catch (error) {
    if (!(error instanceof Error) || error.message !== "需要登录") {
      throw error;
    }
    const [couponResult, productResult] = await Promise.all([
      fetchAdminCoupons({ status: "active", page: 1, pageSize: 100 }),
      fetchAdminProducts({ status: 1, page: 1, pageSize: 100 })
    ]);
    data = {
      coupons: couponResult.list.map((item) => ({
        id: Number(item.id),
        name: item.name,
        type: item.type,
        value: item.value,
        min_amount: item.min_amount,
        remain_count: Number(item.remain_count || 0),
        status: item.status,
        expire_time: item.expire_time,
        available: item.status === "active" && Number(item.remain_count || 0) > 0
      })),
      products: productResult.list.map((item) => {
        const stockAvailable = Number(
          (item as ProductRow & { stock_available?: number; reserved_stock?: number }).stock_available ??
            item.stock ??
            0
        );
        return {
          id: Number(item.id),
          name: item.name,
          stock: Number(item.stock || 0),
          reserved_stock: Number((item as ProductRow & { reserved_stock?: number }).reserved_stock || 0),
          stock_available: stockAvailable,
          is_on_sale: Number(item.is_on_sale || 0),
          cover_image: item.cover_image,
          available: Number(item.is_on_sale || 0) === 1 && stockAvailable > 0
        };
      })
    };
  }
  return {
    coupons: Array.isArray(data?.coupons) ? data.coupons : [],
    products: Array.isArray(data?.products) ? data.products : []
  };
}

/** 检查礼品卡兑换码是否重复；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function checkGiftCardCode(code: string): Promise<{ exists: boolean; code: string }> {
  const result = await callCloudFunction<CloudFunctionResponse<{ exists: boolean; code: string }>>("giftCard", {
    action: "adminCheckCode",
    code
  });
  return unwrapCloudResponse(result, "校验兑换码失败");
}

/** 新增礼品卡资料；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function createGiftCard(payload: SaveGiftCardInput): Promise<{ id: number; code: string }> {
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number; code: string }>>("giftCard", {
    action: "adminCreate",
    ...payload
  });
  return unwrapCloudResponse(result, "创建礼品卡失败");
}

/** 批量导入礼品卡列表；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function importGiftCards(payload: ImportGiftCardsInput): Promise<{
  inserted: number;
  skipped: number;
  existing: string[];
  duplicatesInInput: string[];
}> {
  const result = await callCloudFunction<CloudFunctionResponse<{
    inserted: number;
    skipped: number;
    existing: string[];
    duplicatesInInput: string[];
  }>>("giftCard", {
    action: "adminImport",
    ...payload
  });
  const data = unwrapCloudResponse(result, "批量导入礼品卡失败");
  return {
    inserted: Number(data?.inserted || 0),
    skipped: Number(data?.skipped || 0),
    existing: Array.isArray(data?.existing) ? data.existing : [],
    duplicatesInInput: Array.isArray(data?.duplicatesInInput) ? data.duplicatesInInput : []
  };
}

/** 更新礼品卡资料；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function updateGiftCard(payload: {
  id: number;
  title?: string;
  status?: "unused" | "disabled" | "expired";
  expire_time?: string;
  admin_note?: string;
}): Promise<{ id: number; status: string }> {
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number; status: string }>>("giftCard", {
    action: "adminUpdate",
    ...payload
  });
  return unwrapCloudResponse(result, "更新礼品卡失败");
}

export interface InquiryRow {
  id: number;
  name: string;
  gender: string;
  scale: string;
  phone: string;
  wechat: string;
  address: string;
  intention: string;
  _openid: string;
  status: number;
  created_at: string;
}

export interface InquiryListResult {
  list: InquiryRow[];
  total: number;
}

export interface InquiryQuery {
  keyword?: string;
  status?: number;
  page?: number;
  pageSize?: number;
}

/** 查询优惠券活动列表；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchAdminCoupons(query: AdminCouponQuery): Promise<AdminCouponListResult> {
  const result = await callCloudFunction<CloudFunctionResponse<AdminCouponListResult>>(
    "admin-coupon",
    {
      action: "list",
      keyword: (query.keyword || "").trim(),
      status: (query.status || "").trim(),
      page: query.page || 1,
      pageSize: query.pageSize || 50
    }
  );
  const data = unwrapCloudResponse(result, "获取优惠券列表失败");
  return {
    list: Array.isArray(data?.list) ? data.list : [],
    total: Number(data?.total || 0)
  };
}

/** 预览优惠券发放对象；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function previewCouponTargets(
  input: PreviewCouponTargetsInput
): Promise<CouponTargetPreviewResult> {
  const result = await callCloudFunction<CloudFunctionResponse<CouponTargetPreviewResult>>(
    "admin-coupon",
    {
      action: "previewTargets",
      targetType: input.targetType,
      phones: input.phones || [],
      openids: input.openids || []
    }
  );
  const data = unwrapCloudResponse(result, "预估发放人群失败");
  return {
    targetType: data.targetType,
    total: Number(data.total || 0),
    missing: Array.isArray(data.missing) ? data.missing : [],
    samples: Array.isArray(data.samples) ? data.samples : []
  };
}

/** 发放优惠券活动；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function issueAdminCoupon(payload: IssueCouponInput): Promise<CouponIssueResult> {
  const result = await callCloudFunction<CloudFunctionResponse<CouponIssueResult>>("admin-coupon", {
    action: "issue",
    ...payload
  });
  const data = unwrapCloudResponse(result, "发放优惠券失败");
  return {
    couponId: Number(data?.couponId || 0),
    couponName: String(data?.couponName || ""),
    issuedCount: Number(data?.issuedCount || 0),
    skippedNoOpenid: Number(data?.skippedNoOpenid || 0),
    missing: Array.isArray(data?.missing) ? data.missing : []
  };
}

/** 删除优惠券活动；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function deleteAdminCoupon(id: number): Promise<{ id: number }> {
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number }>>("admin-coupon", {
    action: "delete",
    id
  });
  return unwrapCloudResponse(result, "删除优惠券失败");
}

export interface ScissorsRow {
  id: number;
  sn: string;
  batch_no: string | null;
  product_id: number;
  spec_id: number | null;
  sku: string | null;
  spec_name: string | null;
  card_image: string | null;
  legacy_image?: string | null;
  matched_spec_id: number | null;
  matched_spec_name: string | null;
  matched_sku: string | null;
  spec_count: number | null;
  name: string;
  model: string | null;
  image: string | null;
  produce_date: string | null;
  warranty_months: number;
  points_value: number;
  status: "unused" | "sold" | "bound" | "expired";
  created_at: string | null;
  updated_at: string | null;
  bound_user_id: number | null;
  bound_at: string | null;
  bound_username: string | null;
  bound_phone: string | null;
  bound_openid: string | null;
}

export interface ScissorsListResult {
  list: ScissorsRow[];
  total: number;
}

export interface ScissorsQuery {
  sn?: string;
  batchNo?: string;
  status?: string;
  productId?: number;
  specId?: number;
  page?: number;
  pageSize?: number;
}

export interface ScissorsBatchRow {
  batch_no: string;
  product_id: number;
  name: string;
  matched_spec_id?: number | null;
  spec_name?: string | null;
  sku?: string | null;
  points_value: number;
  warranty_months: number;
  produce_date: string | null;
  total_count: number;
  unused_count: number;
  bound_count: number;
  sold_count: number;
  expired_count: number;
  created_at: string | null;
}

export interface ScissorsBatchListResult {
  list: ScissorsBatchRow[];
  total: number;
}

export interface ScissorsProductOption {
  id: number;
  name: string;
  cover_image?: string | null;
  specs?: Array<{
    id: number;
    product_id: number;
    name: string;
    image?: string | null;
    price?: number;
    sort_order?: number;
    sku?: string | null;
  }>;
}

export interface BatchGenerateScissorsInput {
  product_id: number;
  spec_id?: number;
  sku?: string;
  spec_name?: string;
  card_image?: string;
  count: number;
  points_value: number;
  sn_length?: number;
  warranty_months?: number;
  prefix?: string;
  produce_date?: string;
  name?: string;
  model?: string;
  image?: string;
  batch_no?: string;
}

export interface BatchGenerateScissorsResult {
  batchNo: string;
  count: number;
  productId: number;
  productName: string;
  specId?: number | null;
  specName?: string;
  sku?: string;
  cardImage?: string;
  pointsValue: number;
  warrantyMonths: number;
  produceDate: string | null;
  snLength: number;
  sampleSns: string[];
  allSns: string[];
}

export interface ScissorsDetailResult {
  scissors: ScissorsRow;
  binding: {
    id: number;
    user_id: number;
    sn: string;
    activation_date: string;
    warranty_expire: string;
    status: string;
    remark: string | null;
    source: string;
    created_at: string;
    username: string | null;
    phone: string | null;
    openid: string | null;
  } | null;
  pointsLog: {
    id: number;
    points: number;
    balance: number;
    change_type: string;
    reason: string | null;
    remark: string | null;
    created_at: string;
  } | null;
}

/** 查询剪刀库存列表；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchAdminScissors(query: ScissorsQuery): Promise<ScissorsListResult> {
  if (targetAdminCatalogModeEnabled()) {
    const parameters = new URLSearchParams();
    Object.entries({ sn: query.sn?.trim(), batchNo: query.batchNo?.trim(), status: query.status, productId: query.productId, specId: query.specId, page: query.page || 1, pageSize: query.pageSize || 50 }).forEach(([key, value]) => { if (value !== undefined && value !== '') parameters.set(key, String(value)); });
    return targetAdminRequest<ScissorsListResult>(`/api/v1/admin/scissors?${parameters}`);
  }
  const result = await callCloudFunction<CloudFunctionResponse<ScissorsListResult>>("admin-scissors", {
    action: "list",
    sn: (query.sn || "").trim(),
    batchNo: (query.batchNo || "").trim(),
    status: (query.status || "").trim(),
    productId: query.productId || 0,
    specId: query.specId || 0,
    page: query.page || 1,
    pageSize: query.pageSize || 50
  });
  const data = unwrapCloudResponse(result, "获取 SN 列表失败");
  const list = Array.isArray(data?.list) ? data.list : [];
  const cloudIds = list
    .flatMap((item) => [item.image, item.card_image, item.legacy_image])
    .map((item) => String(item || "").trim())
    .filter((item) => item.startsWith("cloud://"));
  const urlMap = cloudIds.length > 0 ? await resolveAdminFileUrls(cloudIds) : {};
  return {
    list: list.map((item) => ({
      ...item,
      image: item.image && String(item.image).startsWith("cloud://") ? urlMap[item.image] || item.image : item.image,
      card_image:
        item.card_image && String(item.card_image).startsWith("cloud://")
          ? urlMap[item.card_image] || item.card_image
          : item.card_image,
      legacy_image:
        item.legacy_image && String(item.legacy_image).startsWith("cloud://")
          ? urlMap[item.legacy_image] || item.legacy_image
          : item.legacy_image
    })),
    total: Number(data?.total || 0)
  };
}

/** 查询剪刀批次列表；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchAdminScissorsBatches(
  page = 1,
  pageSize = 30
): Promise<ScissorsBatchListResult> {
  if (targetAdminCatalogModeEnabled()) return targetAdminRequest<ScissorsBatchListResult>(`/api/v1/admin/scissors/batches?page=${page}&pageSize=${pageSize}`);
  const result = await callCloudFunction<CloudFunctionResponse<ScissorsBatchListResult>>(
    "admin-scissors",
    {
      action: "listBatches",
      page,
      pageSize
    }
  );
  const data = unwrapCloudResponse(result, "获取 SN 批次失败");
  return {
    list: Array.isArray(data?.list) ? data.list : [],
    total: Number(data?.total || 0)
  };
}

/** 查询剪刀关联商品选项；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchAdminScissorsProducts(): Promise<ScissorsProductOption[]> {
  if (targetAdminCatalogModeEnabled()) return targetAdminRequest<ScissorsProductOption[]>("/api/v1/admin/scissors/products");
  const result = await callCloudFunction<CloudFunctionResponse<ScissorsProductOption[]>>(
    "admin-scissors",
    { action: "listProducts" }
  );
  const data = unwrapCloudResponse(result, "获取商品列表失败");
  return Array.isArray(data) ? data : [];
}

/** 批量生成剪刀序列号批次；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function batchGenerateScissors(
  payload: BatchGenerateScissorsInput
): Promise<BatchGenerateScissorsResult> {
  if (targetAdminCatalogModeEnabled()) return targetAdminRequest<BatchGenerateScissorsResult>("/api/v1/admin/scissors/batches", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
  const result = await callCloudFunction<CloudFunctionResponse<BatchGenerateScissorsResult>>(
    "admin-scissors",
    {
      action: "batchGenerate",
      ...payload
    }
  );
  return unwrapCloudResponse(result, "批量生成 SN 失败");
}

/** 查询剪刀档案详情；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchAdminScissorsDetail(params: {
  id?: number;
  sn?: string;
}): Promise<ScissorsDetailResult> {
  if (targetAdminCatalogModeEnabled()) {
    if (!params.id) throw new Error("新系统仅支持按编号查看 SN 详情");
    return targetAdminRequest<ScissorsDetailResult>(`/api/v1/admin/scissors/${params.id}`);
  }
  const result = await callCloudFunction<CloudFunctionResponse<ScissorsDetailResult>>(
    "admin-scissors",
    {
      action: "detail",
      id: params.id || 0,
      sn: params.sn || ""
    }
  );
  const data = unwrapCloudResponse(result, "获取 SN 详情失败");
  const imageIds = [data?.scissors?.image, data?.scissors?.card_image, data?.scissors?.legacy_image]
    .map((item) => String(item || "").trim())
    .filter((item) => item.startsWith("cloud://"));
  const urlMap = imageIds.length > 0 ? await resolveAdminFileUrls(imageIds) : {};
  if (data?.scissors) {
    const image = String(data.scissors.image || "");
    const cardImage = String(data.scissors.card_image || "");
    const legacyImage = String(data.scissors.legacy_image || "");
    data.scissors.image = image.startsWith("cloud://") ? urlMap[image] || image : data.scissors.image;
    data.scissors.card_image = cardImage.startsWith("cloud://") ? urlMap[cardImage] || cardImage : data.scissors.card_image;
    data.scissors.legacy_image = legacyImage.startsWith("cloud://")
      ? urlMap[legacyImage] || legacyImage
      : data.scissors.legacy_image;
  }
  return data;
}

/** 删除未使用剪刀记录；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function deleteUnusedScissors(ids: number[]): Promise<{ deleted: number; requested: number }> {
  if (targetAdminCatalogModeEnabled()) return targetAdminRequest<{ deleted: number; requested: number }>("/api/v1/admin/scissors", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids }) });
  const result = await callCloudFunction<CloudFunctionResponse<{ deleted: number; requested: number }>>(
    "admin-scissors",
    {
      action: "deleteUnused",
      ids
    }
  );
  return unwrapCloudResponse(result, "删除失败");
}

export interface AdminBannerQuery {
  keyword?: string;
  position?: string;
  is_active?: number;
  page?: number;
  pageSize?: number;
}

export interface AdminBannerListResult {
  list: BannerRow[];
  total: number;
}

export interface AdminBannerInput {
  id?: number;
  title: string;
  subtitle?: string | null;
  image: string;
  mobile_image?: string | null;
  link_type: BannerRow["link_type"];
  link_value?: string | null;
  link_param?: unknown;
  position?: string;
  sort_order?: number;
  is_active?: number;
  start_time?: string | null;
  end_time?: string | null;
}

/** 查询轮播图列表；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchAdminBanners(query: AdminBannerQuery = {}): Promise<AdminBannerListResult> {
  if (targetAdminCatalogModeEnabled()) { const p = new URLSearchParams(); Object.entries({ keyword: query.keyword?.trim(), position: query.position?.trim(), isActive: query.is_active, page: query.page || 1, pageSize: query.pageSize || 50 }).forEach(([k,v]) => { if (v !== undefined && v !== "") p.set(k, String(v)); }); return targetAdminRequest<AdminBannerListResult>(`/api/v1/admin/banners?${p}`); }
  const result = await callCloudFunction<CloudFunctionResponse<AdminBannerListResult>>("admin-banner", {
    action: "list",
    keyword: (query.keyword || "").trim(),
    position: (query.position || "").trim(),
    is_active: query.is_active === undefined ? "" : query.is_active,
    page: query.page || 1,
    pageSize: query.pageSize || 50
  });
  const data = unwrapCloudResponse(result, "获取轮播图列表失败");
  return {
    list: Array.isArray(data?.list) ? data.list : [],
    total: Number(data?.total || 0)
  };
}

/** 查询轮播图详情；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchAdminBannerDetail(id: number): Promise<BannerRow> {
  const result = await callCloudFunction<CloudFunctionResponse<BannerRow>>("admin-banner", {
    action: "detail",
    id
  });
  return unwrapCloudResponse(result, "获取轮播图详情失败");
}

/** 保存轮播图；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function saveAdminBanner(payload: AdminBannerInput): Promise<{ id: number }> {
  if (targetAdminCatalogModeEnabled()) {
    const body = {
      title: payload.title,
      subtitle: payload.subtitle,
      imageIntentId: targetMediaIntentId(payload.image),
      mobileImageIntentId: targetMediaIntentId(payload.mobile_image),
      linkType: payload.link_type,
      linkValue: payload.link_value,
      linkParam: payload.link_param,
      position: payload.position,
      sortOrder: payload.sort_order,
      isActive: payload.is_active,
      startTime: payload.start_time,
      endTime: payload.end_time
    };
    if (!payload.id && !body.imageIntentId) throw new Error("请重新上传轮播封面图");
    return targetAdminRequest<{ id: number }>(payload.id ? `/api/v1/admin/banners/${payload.id}` : "/api/v1/admin/banners", { method: payload.id ? "PUT" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  }
  const action = payload.id ? "update" : "create";
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number }>>("admin-banner", {
    action,
    ...payload
  });
  return unwrapCloudResponse(result, payload.id ? "更新轮播图失败" : "新增轮播图失败");
}

/** 切换显示或上下架状态：轮播图；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function toggleAdminBanner(id: number, isActive: number): Promise<{ id: number; is_active: number }> {
  if (targetAdminCatalogModeEnabled()) {
    const { list } = await targetAdminRequest<AdminBannerListResult>("/api/v1/admin/banners?pageSize=100");
    const banner = list.find((item) => item.id === id);
    if (!banner) throw new Error("轮播图不存在");
    await saveAdminBanner({ ...banner, is_active: isActive });
    return { id, is_active: isActive };
  }
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number; is_active: number }>>(
    "admin-banner",
    {
      action: "toggle",
      id,
      is_active: isActive
    }
  );
  return unwrapCloudResponse(result, "更新轮播图状态失败");
}

/** 更新轮播排序；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function updateAdminBannerSort(id: number, sortOrder: number): Promise<{ id: number; sort_order: number }> {
  if (targetAdminCatalogModeEnabled()) {
    const { list } = await targetAdminRequest<AdminBannerListResult>("/api/v1/admin/banners?pageSize=100");
    const banner = list.find((item) => item.id === id);
    if (!banner) throw new Error("轮播图不存在");
    await saveAdminBanner({ ...banner, sort_order: sortOrder });
    return { id, sort_order: sortOrder };
  }
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number; sort_order: number }>>(
    "admin-banner",
    {
      action: "updateSort",
      id,
      sort_order: sortOrder
    }
  );
  return unwrapCloudResponse(result, "更新轮播图排序失败");
}

/** 删除轮播图；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function deleteAdminBanner(id: number): Promise<{ id: number }> {
  if (targetAdminCatalogModeEnabled()) return targetAdminRequest<{ id: number }>(`/api/v1/admin/banners/${id}`, { method: "DELETE" });
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number }>>("admin-banner", {
    action: "delete",
    id
  });
  return unwrapCloudResponse(result, "删除轮播图失败");
}

/** 查询轮播图列表；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchBanners(): Promise<BannerRow[]> {
  const result = await fetchAdminBanners({ is_active: 1, pageSize: 100 });
  return result.list;
}

/** 保留旧调用名称，商品创建规则仍由对应接口检查。 */
export async function createProduct(payload: CreateProductInput): Promise<{ id: number }> {
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number }>>("product", {
    action: "add",
    ...payload
  });
  return unwrapCloudResponse(result, "创建商品失败");
}

/** 新增商品，提交分类、规格和图片引用。 */
export async function createAdminProduct(payload: CreateProductInput): Promise<{ id: number }> {
  if (!targetAdminCatalogModeEnabled() && payload.params?.["目录系列"]) throw new Error("旧商品函数不支持系列与细分类持久化，请使用目标目录 API 模式；未保存商品");
  if (targetAdminCatalogModeEnabled()) {
    const primarySpec = payload.specs?.[0];
    if (!primarySpec) throw new Error("请至少填写一个规格及其履约信息");
    const intentIds = (items: string[] | undefined) => (items || []).map((item) => targetMediaIntentId(item)).filter((item): item is string => Boolean(item));
    const body = {
      name: payload.name,
      shortName: payload.short_name,
      description: payload.desc,
      price: payload.price,
      categoryId: payload.category_id,
      series: payload.params?.['目录系列'],
      toolGroup: payload.params?.['目录分类'],
      coverImageIntentId: targetMediaIntentId(payload.cover_image),
      imageIntentIds: intentIds(payload.images),
      detailImageIntentIds: intentIds(payload.detail_images),
      scissorsCardImageIntentId: targetMediaIntentId(payload.scissors_card_image),
      params: payload.params,
      stock: payload.stock,
      warrantyMonths: payload.warranty_months,
      hasSpec: payload.has_spec,
      sortOrder: payload.sort_order,
      isOnSale: payload.is_on_sale,
      isRecommend: payload.is_recommend,
      allowCoupon: payload.allow_coupon,
      shippingType: primarySpec.shipping_type,
      shipDeadlineDays: primarySpec.ship_deadline_days,
      shippingPromise: primarySpec.shipping_promise,
      shippingDelayReason: primarySpec.shipping_delay_reason,
      shippingNote: primarySpec.shipping_note,
      specs: (payload.specs || []).map((spec) => ({
        name: spec.name,
        sku: spec.sku,
        imageIntentId: targetMediaIntentId(spec.image),
        cardImageIntentId: targetMediaIntentId(spec.card_image),
        price: spec.price,
        stock: spec.stock,
        sortOrder: spec.sort_order,
        shippingType: spec.shipping_type,
        shipDeadlineDays: spec.ship_deadline_days,
        shippingPromise: spec.shipping_promise,
        shippingDelayReason: spec.shipping_delay_reason,
        shippingNote: spec.shipping_note
      }))
    };
    if (!body.coverImageIntentId) throw new Error("请重新上传商品封面图");
    if (body.imageIntentIds.length !== (payload.images || []).length || body.detailImageIntentIds.length !== (payload.detail_images || []).length) throw new Error("商品图片需重新上传后再保存");
    return targetAdminRequest<{ id: number }>("/api/v1/admin/products", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  }
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number }>>("admin-product", {
    action: "add",
    ...payload
  });
  return unwrapCloudResponse(result, "后台创建商品失败");
}

type TargetProductMediaReference = { intentId: string } | { existingObjectKey: string };

function targetProductMediaReference(value: string | undefined | null): TargetProductMediaReference | null {
  const source = String(value || '').trim();
  if (!source) return null;
  const intentId = targetMediaIntentId(source);
  if (intentId) return { intentId };
  if (source.startsWith('catalog/products/')) return { existingObjectKey: source };
  throw new Error('商品图片已失效，请重新上传后再保存');
}

/** 执行已允许的退款请求，需要管理员权限；不要在普通演示中调用。 */
export async function executeAdminRefund(requestId: number): Promise<{ status: string }> {
  if (!targetAdminOperationsModeEnabled()) throw new Error('请使用服务器管理端执行退款');
  return targetAdminRequest<{ status: string }>(`/api/v1/admin/refund-requests/${requestId}/execute`, { method: 'POST' });
}

type TargetMediaReference = { intentId: string } | { existingObjectKey: string } | null;

function targetMediaReference(value: string | undefined | null): TargetMediaReference {
  const source = String(value || '').trim();
  if (!source) return null;
  const intentId = targetMediaIntentId(source);
  return intentId ? { intentId } : { existingObjectKey: source };
}

function targetPointsProductPayload(payload: CreatePointsProductInput) {
  return {
    productId: payload.product_id || null,
    name: String(payload.name || '').trim(),
    shortName: String(payload.short_name || '').trim(),
    description: String(payload.desc || '').trim(),
    coverImage: targetMediaReference(payload.cover_image),
    images: (payload.images || []).map(targetMediaReference),
    detailImages: (payload.detail_images || []).map(targetMediaReference),
    categoryId: payload.category_id || null,
    pointsPrice: Number(payload.points_price || 0),
    cashPrice: Number(payload.cash_price || 0),
    stock: Number(payload.stock_total || 0),
    stockAdjustment: Number(payload.add_stock || 0),
    minMemberLevel: Number(payload.min_member_level || 1),
    supportMixedPay: Number(payload.support_mixed_pay || 0),
    isOnSale: Number(payload.is_on_sale || 0),
    sortOrder: Number(payload.sort_order || 0),
    specs: (payload.specs || []).map((spec) => ({
      name: spec.name,
      image: targetMediaReference(spec.image),
      pointsPrice: Number(spec.points_price || 0),
      cashPrice: Number(spec.cash_price || 0),
      sortOrder: Number(spec.sort_order || 0)
    }))
  };
}

function asStringArray(value: string[] | string | undefined): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item || '').trim()).filter(Boolean);
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map((item) => String(item || '').trim()).filter(Boolean) : [value.trim()];
  } catch { return [value.trim()]; }
}

async function normalizeTargetPointsProduct(detail: PointsProductRow): Promise<PointsProductRow> {
  const rawCover = String(detail.cover_image || '').trim();
  const rawImages = asStringArray(detail.images);
  const rawDetailImages = asStringArray(detail.detail_images);
  const rawSpecImages = (detail.specs || []).map((spec) => String(spec.image || '').trim()).filter(Boolean);
  const objectKeys = [rawCover, ...rawImages, ...rawDetailImages, ...rawSpecImages].filter((value) => value.startsWith('catalog/'));
  const urlMap = objectKeys.length > 0 ? await resolveAdminFileUrls(objectKeys) : {};
  const preview = (value: string) => urlMap[value] || value;
  return {
    ...detail,
    raw_cover_image: rawCover,
    cover_image: preview(rawCover),
    raw_images: rawImages,
    raw_detail_images: rawDetailImages,
    images: rawImages.map(preview),
    detail_images: rawDetailImages.map(preview),
    specs: (detail.specs || []).map((spec) => {
      const raw = String(spec.image || '').trim();
      return { ...spec, raw_image: raw, image: preview(raw) };
    })
  };
}

function targetProductMediaReferences(values: string[] | undefined): TargetProductMediaReference[] {
  return (values || []).map((value) => {
    const reference = targetProductMediaReference(value);
    if (!reference) throw new Error('商品图片不能为空');
    return reference;
  });
}

function targetProductUpdateBody(payload: CreateProductInput) {
  const primarySpec = payload.specs?.[0];
  if (!primarySpec) throw new Error('请至少填写一个规格及其履约信息');
  return {
    name: payload.name, shortName: payload.short_name, description: payload.desc, price: payload.price, categoryId: payload.category_id,
    coverImage: targetProductMediaReference(payload.cover_image), images: targetProductMediaReferences(payload.images), detailImages: targetProductMediaReferences(payload.detail_images), scissorsCardImage: targetProductMediaReference(payload.scissors_card_image),
    params: payload.params, series: payload.params?.['目录系列'], toolGroup: payload.params?.['目录分类'], stock: payload.stock, warrantyMonths: payload.warranty_months, hasSpec: payload.has_spec, sortOrder: payload.sort_order, isOnSale: payload.is_on_sale, isRecommend: payload.is_recommend, allowCoupon: payload.allow_coupon,
    shippingType: primarySpec.shipping_type, shipDeadlineDays: primarySpec.ship_deadline_days, shippingPromise: primarySpec.shipping_promise, shippingDelayReason: primarySpec.shipping_delay_reason, shippingNote: primarySpec.shipping_note,
    specs: (payload.specs || []).map((spec) => ({ name: spec.name, sku: spec.sku, image: targetProductMediaReference(spec.image), cardImage: targetProductMediaReference(spec.card_image), stock: spec.stock, price: spec.price, sortOrder: spec.sort_order, shippingType: spec.shipping_type, shipDeadlineDays: spec.ship_deadline_days, shippingPromise: spec.shipping_promise, shippingDelayReason: spec.shipping_delay_reason, shippingNote: spec.shipping_note }))
  };
}
/** 读取后台商品详情用于编辑。 */
export async function fetchAdminProductDetail(id: number): Promise<Record<string, unknown>> {
  if (targetAdminCatalogModeEnabled()) return targetAdminRequest<Record<string, unknown>>(`/api/v1/admin/products/${id}`);
  const result = await callCloudFunction<CloudFunctionResponse<Record<string, unknown>>>("admin-product", {
    action: "detail",
    id
  });
  return unwrapCloudResponse(result, "获取商品详情失败");
}

/** 保存商品修改，payload必须含id。 */
export async function updateAdminProduct(payload: CreateProductInput): Promise<{ id: number }> {
  if (!targetAdminCatalogModeEnabled() && payload.params?.["目录系列"]) throw new Error("旧商品函数不支持系列与细分类持久化，请使用目标目录 API 模式；未保存商品");
  if (targetAdminCatalogModeEnabled()) {
    if (!payload.id) throw new Error("商品编号无效");
    return targetAdminRequest<{ id: number }>(`/api/v1/admin/products/${payload.id}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(targetProductUpdateBody(payload)) });
  }
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number }>>("admin-product", {
    action: "update",
    ...payload
  });
  return unwrapCloudResponse(result, "后台更新商品失败");
}

/** 删除商品，后端检查权限和引用关系。 */
export async function deleteAdminProduct(id: number): Promise<{ id: number }> {
  if (targetAdminCatalogModeEnabled()) return targetAdminRequest<{ id: number }>(`/api/v1/admin/products/${id}`, { method: "DELETE" });
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number }>>("admin-product", {
    action: "delete",
    id
  });
  return unwrapCloudResponse(result, "后台删除商品失败");
}

/** 更新商品库存，stock的具体处理以服务器仓储为准。 */
export async function restockAdminProduct(id: number, stock: number): Promise<{ id: number; stock: number }> {
  if (targetAdminCatalogModeEnabled()) return targetAdminRequest<{ id: number; stock: number }>(`/api/v1/admin/products/${id}/stock`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ stock }) });
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number; stock: number }>>("admin-product", {
    action: "restock",
    id,
    stock
  });
  return unwrapCloudResponse(result, "后台更新库存失败");
}

/** 批量上传图片，返回图片引用，不是永久显示URL。 */
export async function uploadAdminImages(files: File[], folder: string) {
  if (targetAdminCatalogModeEnabled() && (folder.startsWith("banners/") || folder.startsWith("products/") || folder.startsWith("points-products/") || folder.startsWith("categories/"))) {
    return Promise.all(files.map((file) => targetAdminUploadImage(file, folder)));
  }
  const uploaded = await Promise.all(
    files.map((file) => {
      const ext = file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".")) : "";
      const cloudPath = `${folder}/${Date.now()}-${Math.random().toString(16).slice(2)}${ext}`;
      return uploadFileToCloud(cloudPath, file);
    })
  );
  return uploaded;
}

/** 把对象引用换成临时图片地址。 */
export async function resolveAdminFileUrls(fileIDs: string[]) {
  if (targetAdminCatalogModeEnabled()) {
    const objectKeys = fileIDs.filter((item) => item.startsWith("catalog/"));
    if (objectKeys.length === 0) return {};
    const data = await targetAdminRequest<{ urls: Record<string, string> }>("/api/v1/admin/media/temporary-urls", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ objectKeys }) });
    return data.urls || {};
  }
  return getTempFileUrlMap(fileIDs);
}

/** 读取商品规格组合。 */
export async function fetchStructuredProductVariants(id: number): Promise<StructuredProductVariantResult> {
  if (!targetAdminCatalogModeEnabled()) throw new Error("结构化商品仅可在目标 API 模式下维护");
  return targetAdminRequest<StructuredProductVariantResult>(`/api/v1/admin/products/${id}/variants`);
}

/** 整体替换规格组合，不是追加单个规格。 */
export async function replaceStructuredProductVariants(id: number, payload: StructuredProductVariantInput): Promise<StructuredProductVariantResult> {
  if (!targetAdminCatalogModeEnabled()) throw new Error("结构化商品仅可在目标 API 模式下维护");
  return targetAdminRequest<StructuredProductVariantResult>(`/api/v1/admin/products/${id}/variants`, {
    method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(payload)
  });
}

/** 旧优惠券规则入口，当前旧适配器会拒绝调用，不能当作已接入功能。 */
export async function fetchCouponRules(): Promise<CouponRuleRow[]> {
  const result = await callCloudFunction<CloudFunctionResponse<CouponRuleRow[]>>("admin-coupon", { action: "rules" });
  const data = unwrapCloudResponse(result, "获取优惠券规则失败");
  return Array.isArray(data) ? data : [];
}

/** 旧优惠券规则保存入口，目前不应作为服务器功能演示。 */
export async function setCouponRule(rule: CouponRuleInput): Promise<{ id: number }> {
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number }>>("admin-coupon", { action: "setRule", ...rule });
  return unwrapCloudResponse(result, "保存优惠券规则失败");
}

/** 旧规则删除入口，目前不应作为服务器功能演示。 */
export async function deleteCouponRule(id: number): Promise<void> {
  await callCloudFunction("admin-coupon", { action: "deleteRule", id });
}

/** 查询合作咨询列表；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function fetchInquiries(query: InquiryQuery): Promise<InquiryListResult> {
  if (targetAdminOperationsModeEnabled()) { const p = new URLSearchParams(); Object.entries({ keyword: query.keyword?.trim(), status: query.status, page: query.page || 1, pageSize: query.pageSize || 20 }).forEach(([key, value]) => { if (value !== undefined && value !== "") p.set(key, String(value)); }); return targetAdminRequest<InquiryListResult>(`/api/v1/admin/inquiries?${p}`); }
  const result = await callCloudFunction<CloudFunctionResponse<InquiryListResult>>("admin-inquiry", {
    action: "list",
    keyword: (query.keyword || "").trim(),
    status: query.status !== undefined ? query.status : -1,
    page: query.page || 1,
    pageSize: query.pageSize || 20
  });
  const data = unwrapCloudResponse(result, "获取合作咨询列表失败");
  return {
    list: Array.isArray(data?.list) ? data.list : [],
    total: Number(data?.total || 0)
  };
}

/** 更新咨询处理状态；参数及结果类型见函数签名，失败由页面捕获并提示。 */
export async function updateInquiryStatus(id: number, status: number): Promise<{ id: number; status: number }> {
  if (targetAdminOperationsModeEnabled()) return targetAdminRequest<{ id: number; status: number }>(`/api/v1/admin/inquiries/${id}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }) });
  const result = await callCloudFunction<CloudFunctionResponse<{ id: number; status: number }>>("admin-inquiry", {
    action: "updateStatus",
    id,
    status
  });
  return unwrapCloudResponse(result, "更新咨询状态失败");
}

export interface SfShipResult {
  localOrderId?: number;
  orderId: string;
  waybillNo: string;
  waybillToken: string;
  status: string;
  deferred?: boolean;
  reused?: boolean;
}

export interface SfShipError {
  id: number;
  orderNo?: string;
  error: string;
}

export interface SfBatchShipResult {
  shipped: SfShipResult[];
  errors: SfShipError[];
}

export interface SfConfirmShipResult {
  shipped: Array<{ id: number; orderNo: string; waybillNo: string; reused?: boolean }>;
  errors: SfShipError[];
}

export interface SfWaybillPrintFile {
  url?: string;
  token?: string;
  waybillNo?: string;
  fileName?: string;
  contentType?: string;
  base64?: string;
  merged?: boolean;
  sourceCount?: number;
  pageCount?: number;
  error?: string;
}

export interface SfWaybillPrintResult {
  templateCode: string;
  fileType: string;
  files: SfWaybillPrintFile[];
}

export interface SfWaybillPrintOptions {
  templateCode?: string;
  customTemplateCode?: string;
  mergePdf?: boolean;
}

export interface SfRouteResult {
  waybillNo: string;
  mailNo: string;
  routes: Array<{
    acceptTime: string;
    acceptAddress: string;
    remark: string;
    opCode: string;
  }>;
}

export interface SfHealthResult {
  configured: boolean;
  partnerID?: string;
  isProd?: boolean;
  baseUrl?: string;
  tokenValid?: boolean;
  sender?: { company: string; contact: string; tel: string; province: string; city: string; county: string; address: string };
  error?: string;
}

export interface SfWaybillActionResult {
  operation: "cancel" | "intercept";
  orderId: number | null;
  orderNo: string;
  waybillNo: string;
  restoredToPaid?: boolean;
  routeCount?: number;
  message?: string;
  result?: unknown;
}

export interface SfOrderParams {
  orderId: number;
  d_contact: string;
  d_tel: string;
  d_province: string;
  d_city: string;
  d_county: string;
  d_address: string;
  cargoName?: string;
  cargoCount?: number;
  cargoUnit?: string;
  remark?: string;
  expressTypeId?: string | number;
}

/** 顺丰旧入口尚未迁移，服务器模式会拒绝调用，不用于真实物流演示。 */
export async function sfShip(params: SfOrderParams): Promise<SfShipResult> {
  const result = await callCloudFunction<CloudFunctionResponse<SfShipResult>>("sf-express", {
    action: "order",
    deferShip: true,
    ...params
  });
  return unwrapCloudResponse(result, "顺丰下单失败");
}

/** 顺丰旧入口尚未迁移，服务器模式会拒绝调用，不用于真实物流演示。 */
export async function sfBatchShip(orders: SfOrderParams[]): Promise<SfBatchShipResult> {
  const shipped: SfShipResult[] = [];
  const errors: SfShipError[] = [];
  for (const params of orders) {
    try {
      const res = await sfShip(params);
      shipped.push({ ...res, localOrderId: res.localOrderId || params.orderId });
    } catch (e) {
      errors.push({ id: params.orderId, error: e instanceof Error ? e.message : "未知错误" });
    }
  }
  return { shipped, errors };
}

/** 顺丰旧入口尚未迁移，服务器模式会拒绝调用，不用于真实物流演示。 */
export async function sfConfirmShip(
  shipments: Array<{ orderId: number; waybillNo: string }>
): Promise<SfConfirmShipResult> {
  const result = await callCloudFunction<CloudFunctionResponse<SfConfirmShipResult>>("sf-express", {
    action: "confirmShip",
    shipments
  });
  return unwrapCloudResponse(result, "确认顺丰发货失败");
}

/** 顺丰旧入口尚未迁移，服务器模式会拒绝调用，不用于真实物流演示。 */
export async function sfWaybillPrint(
  waybillNos: string[],
  options: SfWaybillPrintOptions = {}
): Promise<SfWaybillPrintResult> {
  const result = await callCloudFunction<CloudFunctionResponse<SfWaybillPrintResult>>("sf-express", {
    action: "print",
    waybillNos: waybillNos.map((item) => String(item || "").trim()).filter(Boolean),
    templateCode: options.templateCode,
    customTemplateCode: options.customTemplateCode,
    includeFileData: true,
    mergePdf: options.mergePdf !== false
  });
  return unwrapCloudResponse(result, "顺丰面单打印失败");
}

/** 顺丰旧入口尚未迁移，服务器模式会拒绝调用，不用于真实物流演示。 */
export async function sfRoute(trackingNumber: string): Promise<SfRouteResult> {
  const result = await callCloudFunction<CloudFunctionResponse<SfRouteResult>>("sf-express", {
    action: "route",
    trackingNumber
  });
  return unwrapCloudResponse(result, "顺丰轨迹查询失败");
}

/** 顺丰旧入口尚未迁移，服务器模式会拒绝调用，不用于真实物流演示。 */
export async function sfCancelWaybill(params: { orderId?: number; orderNo?: string; waybillNo: string }): Promise<SfWaybillActionResult> {
  const result = await callCloudFunction<CloudFunctionResponse<SfWaybillActionResult>>("sf-express", {
    action: "cancel",
    ...params
  });
  return unwrapCloudResponse(result, "顺丰运单取消失败");
}

/** 顺丰旧入口尚未迁移，服务器模式会拒绝调用，不用于真实物流演示。 */
export async function sfInterceptWaybill(params: { orderId?: number; orderNo?: string; waybillNo: string }): Promise<SfWaybillActionResult> {
  const result = await callCloudFunction<CloudFunctionResponse<SfWaybillActionResult>>("sf-express", {
    action: "intercept",
    ...params
  });
  return unwrapCloudResponse(result, "顺丰运单拦截失败");
}

/** 顺丰旧入口尚未迁移，服务器模式会拒绝调用，不用于真实物流演示。 */
export async function sfHealth(): Promise<SfHealthResult> {
  const result = await callCloudFunction<CloudFunctionResponse<SfHealthResult>>("sf-express", {
    action: "health"
  });
  return unwrapCloudResponse(result, "顺丰配置检查失败");
}


