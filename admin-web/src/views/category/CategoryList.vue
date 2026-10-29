<template>
  <div class="category-page">
    <div class="page-toolbar">
      <div>
        <p class="page-eyebrow">商品分类 · 两端共用</p>
        <h2>系列与剪型</h2>
        <p>先选择系列，再查看剪型；网页和小程序共用一份商品归属。</p>
      </div>
      <el-button type="primary" @click="openCreate">新增分类</el-button>
    </div>

    <el-card class="filter-card" shadow="never">
      <el-form :inline="true" :model="query" class="filter-form" @submit.prevent>
        <el-form-item label="关键词">
          <el-input
            v-model="query.keyword"
            clearable
            placeholder="分类名称 / 描述"
            @keyup.enter="loadCategories"
          />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.is_show" class="status-select" placeholder="全部状态">
            <el-option label="全部" value="" />
            <el-option label="启用" :value="1" />
            <el-option label="停用" :value="0" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadCategories">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-alert v-if="loadError" :title="loadError" type="error" :closable="false"><el-button link @click="loadCategories">重试加载</el-button></el-alert>
    <div class="category-structure" v-loading="loading">
      <aside class="category-tree-panel" aria-label="系列与剪型层级">
        <h3>分类层级</h3>
        <p>同名剪型按所属系列区分</p>
        <el-button class="all-categories" :type="selectedId === null ? 'primary' : 'default'" plain @click="selectedId = null">全部分类</el-button>
        <el-tree :data="treeRows" node-key="id" :current-node-key="selectedId ?? undefined" default-expand-all highlight-current :expand-on-click-node="false" empty-text="没有匹配的分类" @node-click="selectCategory" />
      </aside>
      <section class="category-context" aria-label="分类详情与展示位置">
        <div class="context-heading">
          <div><p class="page-eyebrow">{{ selectedRow?.parent_id ? '剪型' : selectedRow ? '系列' : '全部分类' }}</p><h3>{{ selectedRow ? categoryPath(selectedRow, hierarchyRows) : '选择左侧分类，查看归属与展示位置' }}</h3></div>
          <el-button v-if="selectedRow" @click="openEdit(selectedRow)">编辑共用分类</el-button>
        </div>
        <el-radio-group v-model="positionView" aria-label="查看分类展示位置">
          <el-radio-button value="common">共用资料</el-radio-button>
          <el-radio-button value="web">网页模拟预览</el-radio-button>
          <el-radio-button value="miniprogram">小程序模拟预览</el-radio-button>
        </el-radio-group>
        <div class="position-content" aria-live="polite">
          <template v-if="positionView === 'common'">
            <h4>一份分类，两端使用</h4>
            <p>系列与剪型决定商品归属。修改分类会影响两端共用资料，不会只修改某一个端。</p>
            <p v-if="selectedRow">当前状态：{{ selectedRow.is_show === 1 ? '启用' : '停用' }} · 同级排序 {{ selectedRow.sort_order }}{{ parentHidden ? ' · 所属系列已停用' : '' }}</p>
          </template>
        </div>
        <el-button :loading="previewLoading" @click="loadPreviewProducts">刷新商品数据</el-button>
        <CategoryLivePreview :mode="positionView === 'miniprogram' ? 'miniprogram' : 'web'" :categories="hierarchyRows" :products="previewProducts" :selected-id="selectedId" :loading="previewLoading" :error="previewError" @refresh="loadPreviewProducts">{{ previewUpdated ? '商品读取时间：' + previewUpdated + '。' : '' }}</CategoryLivePreview>
      </section>
    </div>

    <el-card shadow="never">
      <template #header>{{ selectedRow ? categoryPath(selectedRow, hierarchyRows) + ' · 共用分类资料' : '全部分类资料' }}</template>
      <el-table :data="branchRows" border v-loading="loading" row-key="id">
        <el-table-column prop="id" label="ID" width="90" />
        <el-table-column label="所属系列" width="140">
          <template #default="{ row }">{{ row.parent_id ? hierarchyRows.find(item => item.id === row.parent_id)?.name || '父级缺失' : '顶级系列' }}</template>
        </el-table-column>
        <el-table-column label="分类名称" min-width="180">
          <template #default="{ row }">
            <div class="name-cell">
              <el-button link type="primary" @click="selectedId = row.id">{{ categoryPath(row, hierarchyRows) }}</el-button>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="description" label="描述" min-width="220" show-overflow-tooltip />
        <el-table-column prop="sort_order" label="排序" width="100" />
        <el-table-column label="关联商品" width="120"><template #default="{ row }">{{ verifiedCounts[row.id] ?? '删除前核查' }}</template></el-table-column>
        <el-table-column label="显示状态" width="120">
          <template #default="{ row }">
            <el-tag :type="row.status === 'active' ? 'success' : 'info'">
              {{ row.status === "active" ? "启用" : "停用" }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="updated_at" label="更新时间" width="180" show-overflow-tooltip />
        <el-table-column label="操作" width="240" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link :type="row.is_show === 1 ? 'warning' : 'success'" @click="handleToggle(row)">
              {{ row.is_show === 1 ? "停用" : "启用" }}
            </el-button>
            <el-button link type="danger" :loading="deletingId === row.id" :disabled="deletingId !== null && deletingId !== row.id" @click="handleDelete(row)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-footer">
        当前 {{ branchRows.length }} 个分类 · 查询共 {{ total }} 个
      </div>
    </el-card>

    <CategoryProductsDialog v-if="associatedCategory" :root="associatedCategory" :categories="hierarchyRows" @close="associatedCategory = null" @changed="refreshAfterProductDelete" @delete-category="handleDelete" />
    <el-dialog v-model="dialogVisible" :title="editingRow ? '编辑共用分类 · ' + categoryPath(editingRow, hierarchyRows) : '新增共用分类'" width="min(1120px, 96vw)">
      <el-alert title="保存将修改两端共用资料，不是某一端的专属配置" type="warning" :closable="false" class="edit-impact" />
      <div class="category-editor-grid">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="96px">
        <el-form-item label="所属系列">
          <el-select v-model="form.parent_id" placeholder="顶级系列" clearable>
            <el-option v-for="row in parentOptions" :key="row.id" :label="row.name" :value="row.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="分类名称" prop="name">
          <el-input v-model="form.name" maxlength="40" show-word-limit placeholder="请输入分类名称" />
        </el-form-item>
        <el-form-item label="分类描述">
          <el-input
            v-model="form.description"
            type="textarea"
            maxlength="200"
            show-word-limit
            :autosize="{ minRows: 3, maxRows: 5 }"
            placeholder="请输入分类描述"
          />
        </el-form-item>
        <el-form-item v-if="targetMode" label="分类图标">
          <el-upload :show-file-list="false" :auto-upload="false" accept="image/jpeg,image/png,image/webp" :on-change="handleIconChange">
            <el-button>上传图标</el-button>
          </el-upload>
          <el-button v-if="form.icon" link type="danger" @click="form.icon = ''">移除</el-button>
        </el-form-item>
        <el-form-item v-else label="图标地址">
          <el-input v-model="form.icon" placeholder="可选，用于前台小图标" />
        </el-form-item>
        <el-form-item v-if="targetMode" label="分类图片">
          <el-upload :show-file-list="false" :auto-upload="false" accept="image/jpeg,image/png,image/webp" :on-change="handleImageChange">
            <el-button>上传图片</el-button>
          </el-upload>
          <el-button v-if="form.image" link type="danger" @click="form.image = ''">移除</el-button>
        </el-form-item>
        <el-form-item v-else label="图片地址">
          <el-input v-model="form.image" placeholder="可选，用于分类封面图" />
        </el-form-item>
        <el-form-item label="同级排序">
          <el-input-number v-model="form.sort_order" :min="0" :max="999999" controls-position="right" />
        </el-form-item>
        <el-form-item label="显示状态">
          <el-switch v-model="form.is_show" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" />
        </el-form-item>
        <el-form-item label="历史导航标记">
          <el-switch v-model="form.is_nav" :active-value="1" :inactive-value="0" active-text="显示" inactive-text="隐藏" />
        </el-form-item>
        <p class="field-note">导航标记、分类封面不控制现有两端固定导航；不同入口的实际用法请看展示位置说明。</p>
      </el-form>
      <section class="draft-preview-panel" aria-label="分类草稿预览">
        <el-radio-group v-model="draftMode" aria-label="草稿模拟设备"><el-radio-button value="web">网页</el-radio-button><el-radio-button value="miniprogram">小程序</el-radio-button></el-radio-group>
        <p class="field-note">草稿：{{ draftCategory.name || '未命名分类' }} · {{ draftCategory.is_show === 1 ? '启用' : '停用' }} · 排序 {{ draftCategory.sort_order }}</p>
        <CategoryLivePreview :mode="draftMode" :categories="hierarchyRows" :products="previewProducts" :selected-id="editingId" :draft="draftCategory" :loading="previewLoading" :error="previewError" @refresh="loadPreviewProducts" />
      </section>
      </div>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { categoryTree, categoryPath, categoryBranch } from '../../lib/category-structure';
import CategoryLivePreview from '../../components/CategoryLivePreview.vue';
import CategoryProductsDialog from '../../components/CategoryProductsDialog.vue';
import type { PreviewProduct } from '../../lib/category-preview';
import { targetAdminRequest } from '../../lib/target-admin-auth';
import { ElMessage, ElMessageBox, type FormInstance, type FormRules, type UploadFile } from "element-plus";
import {
  createAdminCategory,
  deleteAdminCategory,
  fetchAdminCategories,
  fetchAdminProducts,
  toggleAdminCategory,
  updateAdminCategory,
  uploadAdminImages,
  type CategoryInput,
  type CategoryQuery
} from "../../api/admin";
import type { CategoryRow } from "../../api/types";
import { targetAdminCatalogModeEnabled } from "../../lib/target-admin-auth";
import { seriesKey } from "../../../../sravx/common/product-classification.mjs";

const rows = ref<CategoryRow[]>([]);
const hierarchyRows = ref<CategoryRow[]>([]);
const loading = ref(false);
const loadError = ref('');
const saving = ref(false);
const deletingId = ref<number | null>(null);
const associatedCategory = ref<CategoryRow | null>(null);
const verifiedCounts = reactive<Record<number, number>>({});
const total = ref(0);
const dialogVisible = ref(false);
const editingId = ref<number | null>(null);
const formRef = ref<FormInstance>();
const targetMode = targetAdminCatalogModeEnabled();
const route = useRoute();
const selectedId = ref<number | null>(null);
const positionView = ref('common');
const draftMode = ref<'web' | 'miniprogram'>('web');
const previewProducts = ref<PreviewProduct[]>([]);
const previewLoading = ref(false), previewError = ref(''), previewUpdated = ref('');
watch(() => route.query.view, value => { positionView.value = value === 'web' || value === 'miniprogram' ? value : 'common'; }, { immediate: true });
const treeRows = computed(() => categoryTree(hierarchyRows.value, rows.value));
const selectedRow = computed(() => hierarchyRows.value.find(row => row.id === selectedId.value));
const editingRow = computed(() => hierarchyRows.value.find(row => row.id === editingId.value));
const selectedRoot = computed(() => selectedRow.value?.parent_id ? hierarchyRows.value.find(row => row.id === selectedRow.value?.parent_id) : selectedRow.value);
const parentHidden = computed(() => Boolean(selectedRow.value?.parent_id && selectedRoot.value?.is_show !== 1));
const branchRows = computed(() => categoryBranch(selectedId.value, rows.value));
function selectCategory(node: { id: number }) { selectedId.value = node.id; }
const parentOptions = computed(() => hierarchyRows.value.filter(row => !row.parent_id && row.id !== editingId.value && Boolean(seriesKey(row.name))));

const query = reactive<CategoryQuery>({
  keyword: "",
  is_show: ""
});

const form = reactive<CategoryInput>({
  name: "",
  description: "",
  icon: "",
  image: "",
  sort_order: 0,
  is_show: 1,
  is_nav: 0
});
const draftCategory = computed<CategoryRow>(() => ({
  ...editingRow.value, id: editingId.value ?? -1, name: form.name,
  parent_id: form.parent_id ?? null, description: form.description,
  sort_order: form.sort_order ?? 0, is_show: form.is_show ?? 1,
  status: form.is_show === 0 ? 'disabled' : 'active'
}));

async function loadPreviewProducts() {
  if (previewLoading.value) return;
  previewLoading.value = true; previewError.value = '';
  try {
    const products: PreviewProduct[] = [];
    for (let page = 1; page <= 100; page++) {
      // Public catalog provides signed images and the actual starting price, not private admin-only products.
      const batch = await targetAdminRequest<PreviewProduct[]>(`/api/v1/catalog/products?page=${page}&pageSize=100`);
      if (!Array.isArray(batch)) throw new Error('商品预览数据格式错误');
      products.push(...batch);
      if (batch.length < 100) { previewProducts.value = products; previewUpdated.value = new Date().toLocaleTimeString('zh-CN'); return; }
    }
    throw new Error('商品超过预览读取上限，请缩小数据范围');
  } catch (error) {
    previewError.value = error instanceof Error ? error.message : '商品预览加载失败';
  } finally { previewLoading.value = false; }
}

const rules: FormRules<CategoryInput> = {
  name: [
    { required: true, message: "请输入分类名称", trigger: "blur" },
    { min: 1, max: 40, message: "分类名称不超过 40 个字符", trigger: "blur" }
  ]
};

function resetForm() {
  editingId.value = null;
  Object.assign(form, {
    id: undefined,
    parent_id: null,
    name: "",
    description: "",
    icon: "",
    image: "",
    sort_order: 0,
    is_show: 1,
    is_nav: 0
  });
  formRef.value?.clearValidate();
}

async function loadCategories() {
  loading.value = true;
  loadError.value = '';
  try {
    const result = await fetchAdminCategories(query);
    const all = query.keyword || query.is_show !== "" ? (await fetchAdminCategories()).list : result.list;
    rows.value = result.list;
    hierarchyRows.value = all;
    total.value = result.total;
    if (selectedId.value !== null && !result.list.some(row => row.id === selectedId.value || row.parent_id === selectedId.value)) selectedId.value = null;
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '分类加载失败，请重试';
  } finally {
    loading.value = false;
  }
}

function resetQuery() {
  selectedId.value = null;
  query.keyword = "";
  query.is_show = "";
  loadCategories();
}

function openCreate() {
  resetForm();
  dialogVisible.value = true;
}

function openEdit(row: CategoryRow) {
  resetForm();
  editingId.value = row.id;
  Object.assign(form, {
    id: row.id,
    parent_id: row.parent_id ?? null,
    name: row.name,
    description: row.description || "",
    icon: row.icon || "",
    image: row.image || "",
    sort_order: row.sort_order || 0,
    is_show: row.is_show ?? (row.status === "active" ? 1 : 0),
    is_nav: row.is_nav || 0
  });
  dialogVisible.value = true;
}

async function uploadCategoryMedia(field: "icon" | "image", file: UploadFile) {
  if (!file.raw) return;
  try {
    saving.value = true;
    const [uploaded] = await uploadAdminImages([file.raw as unknown as File], "categories");
    if (!uploaded) throw new Error("图片上传失败");
    form[field] = uploaded;
    ElMessage.success("图片已上传，保存分类后生效");
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : "图片上传失败");
  } finally {
    saving.value = false;
  }
}

function handleIconChange(file: UploadFile) {
  return uploadCategoryMedia("icon", file);
}

function handleImageChange(file: UploadFile) {
  return uploadCategoryMedia("image", file);
}

async function handleSubmit() {
  await formRef.value?.validate();
  const parent = parentOptions.value.find(row => row.id === form.parent_id);
  if (form.parent_id && !parent) { ElMessage.warning("请选择有效的顶级系列，不能关联自身或子分类"); return; }
  if (form.parent_id && seriesKey(form.name)) { ElMessage.warning("系列应为顶级分类，不能放在另一个系列下"); return; }
  if (!form.parent_id && !seriesKey(form.name)) { ElMessage.warning("顶级分类请选择 Basic、Pro、Master 或配件；工具分类请先选择所属系列"); return; }
  saving.value = true;
  try {
    const payload: CategoryInput = {
      ...form,
      parent_id: parent?.id ?? null,
      level: parent ? 2 : 1,
      name: form.name.trim(),
      description: form.description?.trim(),
      icon: form.icon?.trim(),
      image: form.image?.trim()
    };
    if (editingId.value) {
      await updateAdminCategory({ ...payload, id: editingId.value });
      ElMessage.success("分类已更新");
    } else {
      await createAdminCategory(payload);
      ElMessage.success("分类已新增");
    }
    dialogVisible.value = false;
    await loadCategories();
  } finally {
    saving.value = false;
  }
}

async function handleToggle(row: CategoryRow) {
  const nextShow = row.is_show === 1 ? 0 : 1;
  await toggleAdminCategory(row.id, nextShow);
  ElMessage.success(nextShow === 1 ? "分类已启用" : "分类已停用");
  await loadCategories();
}

async function handleDelete(row: CategoryRow) {
  if (deletingId.value !== null) return;
  const children = hierarchyRows.value.filter(item => item.parent_id === row.id);
  if (children.length) { associatedCategory.value = row; return; }
  deletingId.value = row.id;
  try {
    // Do not trust categories.product_count: older imports and writes may not maintain it.
    // Include off-sale goods; the server checks all non-deleted products too.
    const products = await fetchAdminProducts({ categoryId: row.id, page: 1, pageSize: 1 });
    verifiedCounts[row.id] = products.total;
    if (products.total > 0) {
      associatedCategory.value = row;
      return;
    }
    try {
      await ElMessageBox.confirm(`确认删除共用分类「${categoryPath(row, hierarchyRows.value)}」？删除后两端目录将不再读取此分类。`, "删除确认", {
        type: "warning", confirmButtonText: "确认删除", cancelButtonText: "取消"
      });
    } catch (action) {
      if (action === 'cancel' || action === 'close') return;
      throw action;
    }
    // Backend guards remain authoritative if products/children were added after the preflight.
    await deleteAdminCategory(row.id);
    associatedCategory.value = null;
    if (selectedId.value === row.id) selectedId.value = null;
    ElMessage.success("分类已删除");
    await loadCategories();
    await loadPreviewProducts();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '分类删除失败，请稍后重试');
  } finally {
    deletingId.value = null;
  }
}

async function refreshAfterProductDelete() {
  for (const id of Object.keys(verifiedCounts)) delete verifiedCounts[Number(id)];
  await loadCategories(); await loadPreviewProducts();
}

onMounted(() => { loadCategories(); loadPreviewProducts(); });
</script>

<style scoped>
.category-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.page-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.page-toolbar h2 {
  margin: 0;
  color: #1f2937;
  font-size: 22px;
  font-weight: 600;
}

.page-eyebrow { margin: 0 0 7px; color: var(--sravx-accent); font-size: 10px; font-weight: 700; letter-spacing: .14em; }
.category-structure { display: grid; grid-template-columns: 260px minmax(0, 1fr); gap: 16px; align-items: start; }
.category-tree-panel, .category-context { padding: 22px; border: 1px solid var(--sravx-line); border-radius: 16px; background: #fff; min-width: 0; }
.category-tree-panel h3, .context-heading h3 { margin: 0; font-size: 18px; color: var(--sravx-ink); }
.category-tree-panel p, .field-note { color: var(--sravx-muted); font-size: 13px; line-height: 1.6; }
.all-categories { width: 100%; margin: 8px 0 14px; }
.category-tree-panel :deep(.el-tree-node__content) { height: 38px; }
.category-tree-panel :deep(.el-tree-node__content:focus-visible) { outline: 2px solid var(--sravx-accent); outline-offset: -2px; }
.context-heading { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 14px; margin-bottom: 22px; }
.position-content { padding: 8px 0; font-size: 14px; line-height: 1.8; }
.category-editor-grid { display:grid; grid-template-columns:minmax(280px, .9fr) minmax(320px, 1.1fr); gap:24px; }
.draft-preview-panel { min-width:0; }
.position-content h4 { margin: 12px 0; font-size: 16px; }
.position-content p { color: var(--sravx-muted); }
.position-content ol { padding-left: 22px; }
.edit-impact { margin-bottom: 20px; }

.page-toolbar p {
  margin: 6px 0 0;
  color: #6b7280;
  font-size: 14px;
}

.filter-card :deep(.el-card__body) {
  padding-bottom: 2px;
}

.filter-form {
  display: flex;
  flex-wrap: wrap;
}

.status-select {
  width: 140px;
}

.name-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.table-footer {
  display: flex;
  justify-content: flex-end;
  padding-top: 14px;
  color: #6b7280;
  font-size: 14px;
}

@media (max-width: 900px) { .category-structure { grid-template-columns: 1fr; } .category-tree-panel :deep(.el-tree) { max-height: 260px; overflow-y: auto; } }
@media (max-width: 800px) { .category-editor-grid { grid-template-columns:1fr; } }
@media (max-width: 600px) { .page-toolbar { align-items: flex-start; } .category-tree-panel, .category-context { padding: 16px; } .category-context :deep(.el-radio-group) { display: flex; flex-wrap: wrap; gap: 4px; } }
</style>
