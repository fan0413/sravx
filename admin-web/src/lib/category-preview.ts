import type { CategoryRow } from '../api/types';
export interface PreviewProduct {
  id: number; name: string; short_name?: string; category_id: number;
  cover_image?: string | null; price: string | number; display_price?: string | number;
  is_on_sale?: number; series?: string; tool_group?: string; params?: unknown;
}
/** Drafts are overlays, never mutations of the saved category array. */
export function previewCategories(rows: CategoryRow[], draft?: CategoryRow | null): CategoryRow[] {
  if (!draft) return rows;
  return [...rows.filter(row => row.id !== draft.id), { ...draft }];
}
export function visiblePreviewProducts(products: PreviewProduct[], categories: CategoryRow[]) {
  const visible = new Set(categories.filter(row => row.is_show === 1).map(row => row.id));
  // The public repository checks the product's immediate category, not its root.
  return products.filter(product => product.is_on_sale !== 0 && visible.has(Number(product.category_id)));
}
