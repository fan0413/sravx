import type { CategoryRow } from '../api/types';
import { seriesKey, toolKey } from '../../../sravx/common/product-classification.mjs';
const ordered = (rows: CategoryRow[]) => [...rows].sort((a,b)=>a.sort_order-b.sort_order || a.id-b.id);
export function editorSeries(rows: CategoryRow[]) {
  const seen = new Set<string>();
  return ordered(rows).filter(row=>!row.parent_id && row.is_show!==0 && seriesKey(row.name)).flatMap(row=>{
    const key=seriesKey(row.name); if(seen.has(key))return []; seen.add(key);return [{key,label:row.name}];
  });
}
export function editorCategories(rows: CategoryRow[], series: string, tool='') {
  const roots=new Set(rows.filter(row=>!row.parent_id && row.is_show!==0 && seriesKey(row.name)===series).map(row=>row.id));
  return ordered(rows).filter(row=>row.is_show!==0 && (series==='accessories' ? roots.has(row.id)||Boolean(row.parent_id&&roots.has(row.parent_id)) : Boolean(row.parent_id&&roots.has(row.parent_id)&&toolKey(row.name)&&(!tool||toolKey(row.name)===tool))));
}
export function editorTools(rows: CategoryRow[], series: string) {
  const seen=new Set<string>();
  return editorCategories(rows,series).flatMap(row=>{const key=toolKey(row.name);if(!key||seen.has(key))return [];seen.add(key);return [{key,label:row.name}];});
}
