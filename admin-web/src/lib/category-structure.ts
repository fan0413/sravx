import type { CategoryRow } from '../api/types';

export interface CategoryNode { id: number; label: string; children: CategoryNode[] }
const ordered = (rows: CategoryRow[]) => [...rows].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);

/** Keep parent context, even when search only matches a child with a repeated name. */
export function categoryTree(all: CategoryRow[], matches: CategoryRow[]): CategoryNode[] {
  const visible = new Set(matches.map(row => row.id));
  const node = (row: CategoryRow): CategoryNode => ({ id: row.id, label: row.name, children: [] });
  const roots = ordered(all.filter(row => !row.parent_id)).flatMap(row => {
    const children = ordered(all.filter(child => child.parent_id === row.id && (visible.has(child.id) || visible.has(row.id)))).map(node);
    return visible.has(row.id) || children.length ? [{ ...node(row), children }] : [];
  });
  // Never silently hide malformed legacy categories whose parent no longer exists.
  const ids = new Set(all.map(row => row.id));
  for (const row of ordered(matches.filter(row => row.parent_id && !ids.has(row.parent_id)))) roots.push({ ...node(row), label: `待核查归属 · ${row.name}` });
  return roots;
}

export function categoryPath(row: CategoryRow, all: CategoryRow[]) {
  if (!row.parent_id) return row.name;
  return `${all.find(parent => parent.id === row.parent_id)?.name || '父级缺失'} / ${row.name}`;
}

export function categoryBranch(id: number | null, rows: CategoryRow[]) {
  return id === null ? rows : rows.filter(row => row.id === id || row.parent_id === id);
}
