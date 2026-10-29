<template>
  <section class="live-preview" aria-label="实时模拟预览">
    <header class="preview-status"><strong>{{ mode === 'web' ? '网页' : '小程序' }} · 实时模拟预览</strong><el-tag :type="draft ? 'warning' : 'info'" size="small">{{ draft ? '未保存草稿' : '已保存分类' }}</el-tag></header>
    <p class="preview-note">{{ draft ? '修改仅叠加到此预览，取消后恢复，不会自动保存。' : '读取当前在售商品；切换系列、剪型可模拟浏览，不产生订单。' }}</p>
    <el-alert v-if="error" :title="error" type="error" :closable="false"><el-button link @click="$emit('refresh')">重试商品预览</el-button></el-alert>
    <div v-else class="preview-viewport" :class="mode" v-loading="loading">
      <nav v-if="mode === 'web'" class="mock-nav" aria-label="网页导航示意"><b>SRAVX</b><span>产品</span><span>理念</span><span>服务</span></nav>
      <div v-else class="mock-mini-header">SRAVX · 选购</div>
      <div class="mock-content">
        <h3>{{ activeSeries ? 'SRAVX ' + activeLabel : '选购 Sravx' }}</h3>
        <p>{{ activeSeries ? (mode === 'web' ? '探索系列工具' : '按用途选') : '从适合你的系列开始' }}</p>
        <div class="mock-series" aria-label="模拟选择系列">
          <button v-for="series in seriesOptions" :key="series.key" :class="{ active: activeSeries === series.key }" :aria-pressed="activeSeries === series.key" @click="chooseSeries(series.key)">
            <img v-if="seriesCover(series.key)" :src="seriesCover(series.key)" alt="" @error="imageFailed" />
            <span>{{ series.label }}</span>
          </button>
          <button v-if="activeSeries" @click="chooseSeries('')">全部系列</button>
        </div>
        <div v-if="activeSeries && activeSeries !== 'accessories'" class="mock-tools" aria-label="模拟选择剪型">
          <button v-for="tool in tools" :key="tool.key" :class="{ active: activeTool === tool.key }" :aria-pressed="activeTool === tool.key" @click="chooseTool(tool.key)">{{ tool.label }}</button>
        </div>
        <div class="mock-result"><b>{{ activeLabel || '全部工具' }}{{ activeTool ? ' / ' + tools.find(x => x.key === activeTool)?.label : '' }}</b><span>{{ filtered.length }} 件</span></div>
        <div v-if="filtered.length" class="mock-products">
          <button v-for="product in filtered" :key="product.id" class="mock-product" @click="detailId = product.id">
            <img v-if="product.cover_image" :src="product.cover_image" :alt="product.name" @error="imageFailed" /><div v-else class="no-picture">暂无商品图片</div>
            <strong>{{ product.short_name || product.name }}</strong><span>¥{{ price(product) }} 起</span>
          </button>
        </div>
        <div v-else class="mock-empty">{{ loading ? '正在读取商品…' : '该分类暂无可展示商品' }}</div>
        <div v-if="detail" class="mock-detail" aria-live="polite"><b>{{ detail.name }}</b><p>¥{{ price(detail) }} 起 · 仅模拟展示，不能下单</p><button @click="detailId = null">关闭商品信息</button></div>
      </div>
    </div>
    <footer class="preview-note"><slot />模拟布局并非微信真机或官网嵌入页。仅含当前公开在售商品；原已隐藏分类启用后需保存并刷新才会读到商品。固定导航／剪型标签和封面取图不会随分类文案、图标或排序强行变化。停用仅影响直属分类商品。</footer>
  </section>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { CategoryRow } from '../api/types';
import { previewCategories, visiblePreviewProducts, type PreviewProduct } from '../lib/category-preview';
import { productClassification, seriesKey } from '../../../sravx/common/product-classification.mjs';
const props = defineProps<{ mode: 'web' | 'miniprogram'; categories: CategoryRow[]; products: PreviewProduct[]; selectedId: number | null; draft?: CategoryRow | null; loading: boolean; error: string }>();
defineEmits<{ refresh: [] }>();
const activeSeries = ref(''), activeTool = ref(''), detailId = ref<number | null>(null);
const seriesOptions = [{key:'basic',label:'Basic'},{key:'pro',label:'Pro'},{key:'master',label:'Master'},{key:'accessories',label:'配件'}];
const tools = [{key:'',label:'全部'},{key:'straight',label:'直剪'},{key:'curved',label:'弯剪'},{key:'thinning',label:'牙剪'},{key:'fishbone',label:'鱼骨剪'},{key:'texturizing',label:'造型剪'}];
const categories = computed(() => previewCategories(props.categories, props.draft));
const visible = computed(() => props.draft?.id === -1 ? [] : visiblePreviewProducts(props.products, categories.value));
const classify = (product: PreviewProduct) => productClassification({ ...product }, categories.value);
const filtered = computed(() => visible.value.filter(product => { const c = classify(product); return (!activeSeries.value || c.series === activeSeries.value) && (!activeTool.value || c.tool === activeTool.value); }));
const activeLabel = computed(() => seriesOptions.find(x => x.key === activeSeries.value)?.label || '');
const detail = computed(() => filtered.value.find(product => product.id === detailId.value));
watch(() => props.selectedId, id => {
  const row = props.categories.find(row => row.id === id);
  const root = row?.parent_id ? props.categories.find(parent => parent.id === row.parent_id) : row;
  activeSeries.value = seriesKey(root?.name || '') || '';
  activeTool.value = row?.parent_id ? productClassification({ category_id: row.id }, props.categories).tool : '';
  detailId.value = null;
}, { immediate: true });
function chooseSeries(key: string) { activeSeries.value = key; activeTool.value = ''; detailId.value = null; }
function chooseTool(key: string) { activeTool.value = key; detailId.value = null; }
function seriesCover(key: string) { return visible.value.find(product => classify(product).series === key)?.cover_image || ''; }
function price(product: PreviewProduct) { const n = Number(product.display_price ?? product.price); return Number.isFinite(n) ? n.toLocaleString('zh-CN', {minimumFractionDigits:2,maximumFractionDigits:2}) : '—'; }
function imageFailed(event: Event) { const image = event.target; if(image instanceof HTMLImageElement) { image.alt = '图片暂不可用，请刷新商品'; } }
</script>
<style scoped>
.preview-status { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; margin:18px 0 8px; }
.preview-note { color:var(--sravx-muted); font-size:12px; line-height:1.7; margin:10px 0; }
.preview-viewport { border:1px solid var(--sravx-line); border-radius:14px; overflow:hidden; background:#f2f2f7; }
.preview-viewport.miniprogram { max-width:390px; margin:12px auto; }
.mock-nav { background:#1d1d1f; color:white; padding:14px 20px; display:flex; align-items:center; gap:26px; font-size:11px; }
.mock-nav b { margin-right:auto; letter-spacing:.08em; }
.mock-mini-header { background:white; text-align:center; padding:18px; font-weight:600; }
.mock-content { padding:22px; max-height:580px; overflow:auto; }
.mock-content h3 { margin:0; font-size:24px; }.mock-content>p { color:#6e6e73; font-size:12px; }
.mock-series, .mock-tools { display:flex; gap:8px; overflow-x:auto; padding:8px 0 14px; }
.mock-series button,.mock-tools button { flex:none; border:1px solid #d2d2d7; border-radius:20px; padding:8px 12px; background:white; color:#1d1d1f; font:inherit; cursor:pointer; font-size:12px; }
.mock-series button.active,.mock-tools button.active { color:white; background:#1d1d1f; border-color:#1d1d1f; }
.mock-series img { width:42px; height:42px; object-fit:contain; display:block; margin:0 auto 6px; }
.mock-result { display:flex; justify-content:space-between; font-size:13px; margin:12px 0; }
.mock-products { display:flex; gap:12px; overflow-x:auto; padding-bottom:12px; }.miniprogram .mock-products { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); }
.mock-product { flex:0 0 180px; min-width:0; padding:0 0 14px; border:0; border-radius:14px; overflow:hidden; background:white; color:#1d1d1f; text-align:left; font:inherit; cursor:pointer; }
.mock-product img,.no-picture { width:100%; height:170px; object-fit:contain; background:#e9edf2; }.miniprogram .mock-product img { object-fit:cover; height:155px; }
.no-picture { display:grid; place-items:center; font-size:12px; color:#6e6e73; }
.mock-product strong,.mock-product span { display:block; margin:10px 12px 0; font-size:12px; overflow-wrap:anywhere; }.mock-product span { color:#6e6e73; }
.mock-empty { padding:50px 14px; text-align:center; color:#6e6e73; font-size:13px; }
.mock-detail { background:white; padding:16px; border:1px solid #d2d2d7; border-radius:12px; font-size:13px; }.mock-detail button { color:#0071e3; background:transparent; border:0; cursor:pointer; }
button:focus-visible { outline:2px solid #0071e3; outline-offset:2px; }
</style>
