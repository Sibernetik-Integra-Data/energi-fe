<template>
  <MdPage :title="t('wageFormula.title')" :description="t('wageFormula.description')">
    <template #actions>
      <button v-if="canWrite" type="button" class="md-btn md-btn--primary" @click="openCreate"><MdIcon name="plus" />{{ t('wageFormula.add') }}</button>
    </template>

    <div class="md-kpis">
      <MdKpi icon="layers" tone="info" :label="t('wageFormula.kpi.works')" :value="workKeys.length" :sub="t('wageFormula.kpi.worksSub', { n: rows.length })"
        action :hint="t('wageFormula.showAll')" @select="clearAll" />
      <MdKpi icon="check" tone="success" :label="t('wageFormula.kpi.current')" :value="countStatus('current')" :sub="t('wageFormula.kpi.currentSub')"
        action :pressed="onlyStatus('current')" @select="quickStatus('current')" />
      <MdKpi icon="calendar" tone="warning" :label="t('wageFormula.kpi.upcoming')" :value="countStatus('upcoming')" :sub="t('wageFormula.kpi.upcomingSub')"
        action :pressed="onlyStatus('upcoming')" @select="quickStatus('upcoming')" />
      <MdKpi icon="bookmark" tone="brand" :label="t('wageFormula.kpi.history')" :value="countStatus('history')" :sub="t('wageFormula.kpi.historySub')"
        action :pressed="onlyStatus('history')" @select="quickStatus('history')" />
    </div>

    <MdBarChart v-if="bars.length" :title="t('wageFormula.chartTitle')" :subtitle="t('wageFormula.chartSubtitle')"
      :legend="STATUSES.map((s) => ({ label: t(`wageFormula.status.${s}`), color: STATUS_COLOR[s] }))"
      :bars="bars" :selected="filterWork" @toggle="toggleWork" />

    <MdDataTable :columns="columns" :rows="filteredRows" :total-rows="rows.length" :loading="loading" :error="error || ''"
      :entity-label="t('wageFormula.entity')" empty-icon="sliders" :empty-text="t('wageFormula.empty')"
      :add-label="t('wageFormula.add')" :can-add="canWrite" initial-sort="order" :aria-label="t('wageFormula.title')"
      @retry="load" @add="openCreate" @clear-filters="clearAll">
      <template #toolbar>
        <label class="md-search">
          <MdIcon name="search" />
          <input v-model.trim="search" type="search" :placeholder="t('wageFormula.searchPlaceholder')" :aria-label="t('wageFormula.searchPlaceholder')" />
        </label>
        <MdDropdown v-model="filterWork" :label="t('wageFormula.col.work')" :options="workOptions" multiple />
        <MdDropdown v-model="filterStatus" :label="t('wageFormula.col.status')" :options="statusOptions" multiple />
      </template>

      <template #cell-name="{ row }">
        <div class="md-ident">
          <span class="md-avatar">{{ row.sort_order }}</span>
          <div><b>{{ row.name }}</b><small><code>{{ row.code }}</code></small></div>
        </div>
      </template>
      <template #cell-work="{ row }">{{ row.tow_name || `#${row.tow_id}` }}</template>
      <template #cell-expression="{ row }"><code class="wf-expr">{{ row.expression }}</code></template>
      <template #cell-total="{ row }">
        <MdBadge :tone="row.include_in_total ? 'success' : 'neutral'">{{ row.include_in_total ? t('wageFormula.inTotal') : t('wageFormula.helper') }}</MdBadge>
      </template>
      <template #cell-order="{ row }"><span class="md-num">{{ row.sort_order }}</span></template>
      <template #cell-period="{ row }"><span class="md-muted">{{ periodText(row) }}</span></template>
      <template #cell-status="{ row }"><MdBadge :tone="statusTone(row)">{{ t(`wageFormula.status.${statusOf(row)}`) }}</MdBadge></template>
      <template #cell-updated_at="{ row }">
        <span class="md-muted">{{ fmtDay(String(row.updated_at || '').slice(0, 10)) }}<template v-if="row.updated_by || row.created_by"> · {{ userName(row.updated_by || row.created_by) }}</template></span>
      </template>

      <template v-if="canWrite" #actions="{ row }">
        <button type="button" class="md-icon-btn" :title="t('wageFormula.newVersion')" :aria-label="t('wageFormula.versionAria', { name: row.name })" @click="open('version', row)"><MdIcon name="layers" /></button>
        <button type="button" class="md-icon-btn" :aria-label="t('wageFormula.editAria', { name: row.name })" @click="open('edit', row)"><MdIcon name="edit" /></button>
        <button type="button" class="md-icon-btn md-icon-btn--danger" :aria-label="t('wageFormula.deleteAria', { name: row.name })" @click="deleteTarget = row; deleteError = ''"><MdIcon name="trash" /></button>
      </template>

      <template #card="{ row }">
        <div class="md-card__top">
          <span class="md-avatar">{{ row.sort_order }}</span>
          <div style="flex: 1"><b class="md-strong">{{ row.name }}</b><div class="md-muted" style="font-size: 12px">{{ row.tow_name }} · <code>{{ row.code }}</code></div></div>
          <MdBadge :tone="statusTone(row)">{{ t(`wageFormula.status.${statusOf(row)}`) }}</MdBadge>
        </div>
        <code class="wf-expr">{{ row.expression }}</code>
      </template>
    </MdDataTable>

    <WageFormulaForm :visible="showForm" :mode="formMode" :item="editing" :works="works" :rows="rows" :submitting="submitting"
      :error="actionError || ''" @submit="save" @cancel="showForm = false" />

    <MdConfirm :open="!!deleteTarget" :title="t('wageFormula.confirmTitle')" :busy="submitting" :error="deleteError"
      @cancel="deleteTarget = null" @confirm="remove">
      <template v-if="deleteTarget">{{ t('wageFormula.confirmText', { name: deleteTarget.name, work: deleteTarget.tow_name || '' }) }}</template>
    </MdConfirm>
  </MdPage>
</template>

<script setup>
// Master Rumus Upah: komponen upah per jenis pekerjaan, berversi tanggal berlaku.
// Owner/Admin boleh mengubah; server memeriksa rumus (variabel dikenal, tanpa rujukan berputar).
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { currentIntlLocale } from '../../../../i18n'
import WageFormulaForm from './WageFormulaForm.vue'
import { createWageFormula, deleteWageFormula, formulaStatus, listTypeOfWork, listWageFormulas, updateWageFormula } from '../model'
import { useToast } from '../../../../utils/toast'
import { useUserNames } from '../../../../auth/useUserNames'
import { useCanManageMasterData } from '../../../../auth/useMasterAccess'
import { MdPage, MdKpi, MdBarChart, MdDataTable, MdDropdown, MdBadge, MdConfirm, MdIcon } from '../../../shared/masterdata-ui'

const { t } = useI18n()
const canWrite = useCanManageMasterData()
const { userName } = useUserNames()
const { show: showToast } = useToast()

const STATUSES = ['current', 'upcoming', 'history']
const STATUS_COLOR = { current: 'var(--success)', upcoming: 'var(--warning, #d9a400)', history: '#94a3b8' }
const columns = computed(() => [
  { key: 'name', label: t('wageFormula.col.component'), sortValue: (r) => r.name },
  { key: 'work', label: t('wageFormula.col.work'), sortValue: (r) => r.tow_name || '' },
  { key: 'expression', label: t('wageFormula.col.expression'), sortable: false },
  { key: 'total', label: t('wageFormula.col.total'), sortValue: (r) => (r.include_in_total ? 0 : 1) },
  { key: 'period', label: t('wageFormula.col.period'), sortValue: (r) => r.effective_from },
  { key: 'status', label: t('wageFormula.col.status'), sortValue: (r) => STATUSES.indexOf(statusOf(r)) },
  { key: 'updated_at', label: t('wageFormula.col.updatedAt') },
  { key: 'order', label: t('wageFormula.col.order'), sortValue: (r) => `${String(r.tow_name).padEnd(40)}${String(r.sort_order).padStart(6, '0')}` }
])

const rows = ref([]); const works = ref([])
const loading = ref(false); const submitting = ref(false)
const error = ref(null); const actionError = ref(null); const deleteError = ref('')
const search = ref(''); const filterWork = ref([]); const filterStatus = ref([])
const showForm = ref(false); const formMode = ref('create'); const editing = ref(null); const deleteTarget = ref(null)

const statusOf = (r) => formulaStatus(r)
const statusTone = (r) => ({ current: 'success', upcoming: 'warning', history: 'neutral' })[statusOf(r)]
const fmtDay = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString(currentIntlLocale(), { day: 'numeric', month: 'short', year: 'numeric' }) : '')
function periodText(r) {
  const from = r.effective_from && r.effective_from > '2000-01-01' ? fmtDay(r.effective_from) : t('wageFormula.sinceStart')
  return r.effective_to ? t('wageFormula.periodRange', { from, to: fmtDay(r.effective_to) }) : t('wageFormula.periodOpen', { from })
}
const countStatus = (s) => rows.value.filter((r) => statusOf(r) === s).length
const workKeys = computed(() => [...new Set(rows.value.map((r) => String(r.tow_id)))])
const workName = (k) => rows.value.find((r) => String(r.tow_id) === k)?.tow_name || `#${k}`
const workOptions = computed(() => workKeys.value.map((k) => ({ value: k, label: workName(k), count: rows.value.filter((r) => String(r.tow_id) === k).length })))
const statusOptions = computed(() => STATUSES.map((s) => ({ value: s, label: t(`wageFormula.status.${s}`), count: countStatus(s) })))
const filteredRows = computed(() => {
  const q = search.value.toLowerCase()
  return rows.value.filter((r) =>
    (!q || `${r.code} ${r.name} ${r.expression} ${r.tow_name || ''} ${r.notes || ''}`.toLowerCase().includes(q)) &&
    (!filterWork.value.length || filterWork.value.includes(String(r.tow_id))) &&
    (!filterStatus.value.length || filterStatus.value.includes(statusOf(r))))
})
const bars = computed(() => workKeys.value.map((k) => {
  const list = rows.value.filter((r) => String(r.tow_id) === k)
  const n = (s) => list.filter((r) => statusOf(r) === s).length
  return {
    key: k, label: workName(k),
    ariaLabel: t('wageFormula.barAria', { label: workName(k), c: n('current'), u: n('upcoming'), h: n('history') }),
    segments: STATUSES.map((s) => ({ value: n(s), color: STATUS_COLOR[s] }))
  }
}))
function clearAll() { search.value = ''; filterWork.value = []; filterStatus.value = [] }
const onlyStatus = (s) => filterStatus.value.length === 1 && filterStatus.value[0] === s
function quickStatus(s) { filterStatus.value = onlyStatus(s) ? [] : [s] }
function toggleWork(k) { filterWork.value = filterWork.value.includes(k) ? filterWork.value.filter((x) => x !== k) : [...filterWork.value, k] }

async function load() {
  loading.value = true; error.value = null
  try {
    const [r, w] = await Promise.all([listWageFormulas(), listTypeOfWork()])
    rows.value = r; works.value = w
  } catch (err) {
    error.value = err?.message || t('wageFormula.loadFailed')
  } finally {
    loading.value = false
  }
}
function open(mode, row) { formMode.value = mode; editing.value = row ? { ...row } : null; actionError.value = null; showForm.value = true }
const openCreate = () => open('create')
async function save(payload) {
  submitting.value = true; actionError.value = null
  try {
    if (formMode.value === 'edit') { await updateWageFormula(editing.value.id, payload); showToast(t('wageFormula.toastUpdated')) }
    else { await createWageFormula(payload); showToast(formMode.value === 'version' ? t('wageFormula.toastVersion') : t('wageFormula.toastCreated')) }
    showForm.value = false; await load()
  } catch (err) {
    actionError.value = err?.message || t('wageFormula.saveFailed')
  } finally {
    submitting.value = false
  }
}
async function remove() {
  if (!deleteTarget.value) return
  submitting.value = true; deleteError.value = ''
  try {
    await deleteWageFormula(deleteTarget.value.id)
    deleteTarget.value = null
    showToast(t('wageFormula.toastDeleted'))
    await load()
  } catch (err) {
    deleteError.value = err?.message || t('wageFormula.deleteFailed')
  } finally {
    submitting.value = false
  }
}
onMounted(load)
</script>

<style scoped>
.wf-expr {
  display: inline-block; max-width: 420px; white-space: pre-wrap; word-break: break-word;
  font-size: 12.5px; padding: 4px 8px; border-radius: 8px; background: var(--surface-muted); color: var(--text);
}
</style>
