<template>
  <el-space wrap><span>已选 {{ selected.length }} 件（仅当前页）</span><el-button type="danger" :disabled="!selected.length || busy || disabled" @click="open">批量删除商品</el-button></el-space>
  <el-dialog v-model="visible" title="批量删除商品确认" width="min(760px, 94vw)" :close-on-click-modal="false" :before-close="close">
    <el-alert title="会影响网页与小程序展示。只删除下方选中商品，不删除分类；每件商品仍由服务器检查权限与关联限制。" type="warning" :closable="false" />
    <el-table :data="snapshot" max-height="300" row-key="id"><el-table-column prop="id" label="商品ID" width="100" /><el-table-column prop="name" label="待删除商品" /></el-table>
    <template v-if="!result">
      <p>输入「删除{{ snapshot.length }}件」后确认。批次可能部分成功，不会自动重试失败项。</p>
      <el-input v-model="confirmation" :disabled="busy" aria-label="批量删除确认文字" :placeholder="'删除' + snapshot.length + '件'" />
      <p v-if="busy" role="status">正在处理 {{ done }} / {{ snapshot.length }} 件，请勿关闭页面。</p>
    </template>
    <template v-else>
      <el-alert :type="result.failed.length ? 'warning' : 'success'" :title="`处理结束：成功 ${result.succeeded.length} 件，未确认成功 ${result.failed.length} 件`" :closable="false" />
      <el-table v-if="result.failed.length" :data="result.failed" max-height="240"><el-table-column prop="id" label="ID" width="90" /><el-table-column prop="name" label="商品" /><el-table-column prop="reason" label="未成功原因" /></el-table>
      <p>列表已请求刷新。失败或网络结果不明确的商品请先核查，再重新勾选处理。</p>
    </template>
    <template #footer><el-button :disabled="busy" @click="visible = false">{{ result ? '关闭结果' : '取消' }}</el-button><el-button v-if="!result" type="danger" :loading="busy" :disabled="busy || confirmation !== `删除${snapshot.length}件`" @click="execute">确认批量删除</el-button></template>
  </el-dialog>
</template>
<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { ElMessage } from 'element-plus';
import { deleteAdminProduct } from '../api/admin';
import { batchDeleteProducts, type DeleteTarget } from '../lib/batch-delete-products';
const props = defineProps<{ selected: DeleteTarget[]; disabled?: boolean }>();
const emit = defineEmits<{ busy: [value: boolean]; completed: [] }>();
const visible = ref(false), busy = ref(false), confirmation = ref(''), done = ref(0);
const snapshot = ref<DeleteTarget[]>([]), result = ref<Awaited<ReturnType<typeof batchDeleteProducts>> | null>(null);
function open() { if (busy.value || props.disabled || !props.selected.length) return; snapshot.value = props.selected.map(row => ({id:row.id,name:row.name})); confirmation.value = ''; done.value = 0; result.value = null; visible.value = true; }
function close(next: () => void) { if (!busy.value) next(); }
function beforeUnload(event: BeforeUnloadEvent) { if (busy.value) { event.preventDefault(); event.returnValue = ''; } }
onBeforeRouteLeave(() => !busy.value);
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload));
async function execute() {
  if (busy.value || result.value || confirmation.value !== `删除${snapshot.value.length}件`) return;
  busy.value = true; emit('busy', true); window.addEventListener('beforeunload', beforeUnload);
  try { result.value = await batchDeleteProducts(snapshot.value, deleteAdminProduct, value => { done.value = value; }); }
  catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : '批量删除未执行'); }
  finally { busy.value = false; emit('busy', false); window.removeEventListener('beforeunload', beforeUnload); emit('completed'); }
}
</script>
