<template>
  <el-dialog :model-value="true" :title="'删除前处理 · ' + categoryPath(root, categories)" width="min(1000px, 96vw)" :close-on-click-modal="false" :before-close="closeDialog">
    <el-alert title="有关联商品时不能删除分类；可在这里逐件确认删除，不会自动批量删除。" type="warning" :closable="false" />
    <p v-if="scopes.length > 1">此系列仍有子分类，可切换查看各分类直属商品；即使商品为空，也需先处理子分类。</p>
    <el-form label-width="96px"><el-form-item label="查看分类"><el-select v-model="scopeId" :disabled="busyId !== null" aria-label="弹窗查看分类"><el-option v-for="row in scopes" :key="row.id" :label="categoryPath(row, categories) + (row.id === root.id ? '（直属）' : '')" :value="row.id" /></el-select></el-form-item></el-form>
    <el-alert v-if="error" :title="error" type="error" :closable="false"><el-button link @click="load">重试关联商品</el-button></el-alert>
    <BatchDeleteProducts :selected="selectedProducts" :disabled="loading || busyId !== null" @busy="batchBusy = $event" @completed="afterBatch" />
    <el-table :data="rows" v-loading="loading" row-key="id" border empty-text="当前分类没有关联商品" @selection-change="selectedProducts = $event">
      <el-table-column type="selection" width="50" :selectable="() => !batchBusy && busyId === null && !loading" />
      <el-table-column prop="id" label="商品ID" width="90" />
      <el-table-column prop="name" label="商品名称" min-width="200" />
      <el-table-column label="状态" width="95"><template #default="{ row }"><el-tag :type="row.is_on_sale === 1 ? 'success' : 'info'">{{ row.is_on_sale === 1 ? '上架' : '下架' }}</el-tag></template></el-table-column>
      <el-table-column prop="stock" label="库存" width="90" />
      <el-table-column label="规格" min-width="190"><template #default="{ row }"><el-button link :loading="specLoading[row.id]" @click="readSpecs(row.id)">查看规格</el-button><p v-if="specs[row.id]">{{ specs[row.id] }}</p></template></el-table-column>
      <el-table-column label="操作" width="120"><template #default="{ row }"><el-button link type="danger" :loading="busyId === row.id" :disabled="busyId !== null || loading" @click="removeProduct(row)">删除商品</el-button></template></el-table-column>
    </el-table>
    <p>当前分类共 {{ total }} 件关联商品，含下架商品。</p>
    <el-pagination layout="prev, pager, next" :total="total" :page-size="20" :current-page="page" :disabled="busyId !== null || loading" @current-change="changePage" />
    <template #footer><el-button :disabled="busyId !== null" @click="closeDialog()">关闭</el-button><el-button :disabled="busyId !== null || loading" @click="load">刷新列表</el-button><el-button type="danger" :disabled="busyId !== null || loading || Boolean(error) || total > 0 || !scope || hasChildren" @click="requestCategoryDelete">继续删除此空分类</el-button></template>
  </el-dialog>
</template>
<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { deleteAdminProduct, fetchAdminProductDetail, fetchAdminProducts } from '../api/admin';
import type { CategoryRow, ProductRow } from '../api/types';
import { categoryPath } from '../lib/category-structure';
import BatchDeleteProducts from './BatchDeleteProducts.vue';
const batchBusy = ref(false), selectedProducts = ref<ProductRow[]>([]);
const props = defineProps<{root: CategoryRow; categories: CategoryRow[]}>();
const emit = defineEmits<{ close: []; changed: []; deleteCategory: [row: CategoryRow] }>();
const scopes = computed(() => props.categories.filter(row => row.id === props.root.id || row.parent_id === props.root.id));
const scopeId = ref(props.root.id), page = ref(1), total = ref(0), rows = ref<ProductRow[]>([]), loading = ref(false), error = ref(''), busyId = ref<number | null>(null);
const specs = reactive<Record<number,string>>({}), specLoading = reactive<Record<number,boolean>>({});
const scope = computed(() => scopes.value.find(row => row.id === scopeId.value));
const hasChildren = computed(() => props.categories.some(row => row.parent_id === scopeId.value));
let sequence = 0;
onBeforeUnmount(() => { sequence++; });
watch(() => props.root.id, id => { scopeId.value = id; page.value = 1; });
watch(scopeId, () => { page.value = 1; load(); }, { immediate: true });
async function load() {
  if (batchBusy.value) return;
  selectedProducts.value = [];
  const token = ++sequence; loading.value = true; error.value = ''; rows.value = [];
  try {
    const result = await fetchAdminProducts({ categoryId: scopeId.value, page: page.value, pageSize: 20 });
    if (token !== sequence) return;
    total.value = result.total;
    const last = Math.max(1, Math.ceil(result.total / 20));
    if (page.value > last) { page.value = last; await load(); return; }
    rows.value = result.list;
  } catch (cause) { if (token === sequence) error.value = cause instanceof Error ? cause.message : '关联商品加载失败'; }
  finally { if (token === sequence) loading.value = false; }
}
function changePage(value: number) { if (batchBusy.value) return; page.value = value; load(); }
async function afterBatch() { await load(); emit('changed'); }
async function readSpecs(id: number) {
  if (specLoading[id]) return;
  specLoading[id] = true;
  try {
    const detail = await fetchAdminProductDetail(id);
    const values: unknown[] = Array.isArray(detail.specs) ? detail.specs : [];
    specs[id] = values.map(value => value && typeof value === 'object' && 'name' in value ? String(value.name) : '').filter(Boolean).join('；') || '无独立规格';
  } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '规格读取失败'); }
  finally { specLoading[id] = false; }
}
async function removeProduct(row: ProductRow) {
  if (busyId.value !== null || batchBusy.value) return;
  busyId.value = row.id;
  try {
    await ElMessageBox.confirm(`确认删除商品「${row.name}」（ID ${row.id}）？删除后两端不再展示；不会自动删除所在分类。`, '删除商品确认', { type:'warning', confirmButtonText:'确认删除商品', cancelButtonText:'取消' });
    await deleteAdminProduct(row.id);
    ElMessage.success('商品已删除'); delete specs[row.id];
    await load(); emit('changed');
  } catch (cause) {
    if (cause !== 'cancel' && cause !== 'close') ElMessage.error(cause instanceof Error ? cause.message : '商品删除失败');
  } finally { busyId.value = null; }
}
function closeDialog(done?: () => void) { if (busyId.value !== null || batchBusy.value) return; sequence++; emit('close'); done?.(); }
function requestCategoryDelete() { if (!batchBusy.value && scope.value && !error.value && !loading.value && !total.value && !hasChildren.value) emit('deleteCategory', scope.value); }
</script>
