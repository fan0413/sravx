export interface DeleteTarget { id: number; name: string }
export interface DeleteFailure extends DeleteTarget { reason: string }
/** Sequential existing endpoint calls retain per-product server protections; never retry an uncertain write. */
export async function batchDeleteProducts(targets: DeleteTarget[], remove: (id: number) => Promise<unknown>, progress: (done: number) => void = () => {}) {
  const snapshot = targets.map(row => ({ id: row.id, name: row.name }));
  if (!snapshot.length || snapshot.length > 50 || snapshot.some(row => !Number.isSafeInteger(row.id) || row.id <= 0) || new Set(snapshot.map(row => row.id)).size !== snapshot.length) throw new Error('请选择1至50件不同商品');
  const succeeded: DeleteTarget[] = [], failed: DeleteFailure[] = [];
  for (const row of snapshot) {
    try { await remove(row.id); succeeded.push(row); }
    catch (cause) { failed.push({ ...row, reason: cause instanceof Error ? cause.message : '未确认删除成功，请刷新核查' }); }
    progress(succeeded.length + failed.length);
  }
  return { succeeded, failed };
}
