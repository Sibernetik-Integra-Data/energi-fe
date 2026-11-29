<template>
  <MdPage :title="t('wageRule.title')" :description="t('wageRule.description')">
    <template #actions>
      <button v-if="canWrite" type="button" class="md-btn md-btn--primary" @click="openCreate"><MdIcon name="plus" />{{ t('wageRule.add') }}</button>
    </template>

    <div class="md-kpis">
      <MdKpi icon="sliders" tone="info" :label="t('wageRule.kpi.rules')" :value="ruleKeys" :sub="t('wageRule.kpi.rulesSub', { n: rows.length })"
        action :hint="t('wageRule.showAll')" @select="clearAll" />
      <MdKpi icon="check" tone="success" :label="t('wageRule.kpi.current')" :value="countStatus('current')" :sub="t('wageRule.kpi.currentSub')"
        action :pressed="onlyStatus('current')" @select="quickStatus('current')" />
      <MdKpi icon="bookmark" tone="warning" :label="t('wageRule.kpi.undecided')" :value="undecidedCount" :sub="t('wageRule.kpi.undecidedSub')"
        action :pressed="filterUndecided" @select="filterUndecided = !filterUndecided" />
      <MdKpi icon="layers" tone="brand" :label="t('wageRule.kpi.history')" :value="countStatus('history') + countStatus('upcoming')"
        :sub="t('wageRule.kpi.historySub', { n: countStatus('upcoming') })" action :pressed="onlyNotCurrent" @select="quickNotCurrent" />
    </div>

    <MdBarChart
      v-if="bars.length"
      :title="t('wageRule.chartTitle')"
      :subtitle="t('wageRule.chartSubtitle', { n: rows.length, g: scopeKeys.length })"
      :legend="STATUSES.map((s) => ({ label: t(`wageRule.status.${s}`), color: STATUS_COLOR[s] }))"
      :bars="bars"
      :selected="filterScope"
      @toggle="toggleScope" />

    <MdDataTable
      ref="table"
      :columns="columns"
      :rows="filteredRows"
      :total-rows="rows.length"
      :loading="loading"
      :error="error || ''"
      :entity-label="t('wageRule.entity')"
      empty-icon="sliders"
      :empty-text="t('wageRule.empty')"
      :add-label="t('wageRule.add')"
      :can-add="canWrite"
      initial-sort="code"
      :aria-label="t('wageRule.tableAria')"
      @retry="load"
      @add="openCreate"
      @clear-filters="clearAll">
      <template #toolbar>
        <label class="md-search">
          <MdIcon name="search" />
          <input v-model.trim="search" type="search" :placeholder="t('wageRule.searchPlaceholder')" :aria-label="t('wageRule.searchAria')" />
        </label>
        <MdDropdown v-model="filterScope" :label="t('wageRule.col.scope')" :options="scopeFilterOptions" multiple />
        <MdDropdown v-model="filterStatus" :label="t('wageRule.col.status')" :options="statusFilterOptions" multiple />
        <div class="md-chips">
          <button v-for="c in chips" :key="c.key" type="button" class="md-chip" :aria-label="t('wageRule.removeFilter', { label: c.label })" @click="c.remove()">
            {{ c.label }}<MdIcon name="x" :size="14" :stroke="2.4" />
          </button>
          <button v-if="chips.length > 1" type="button" class="md-btn md-btn--ghost md-btn--sm" @click="clearAll">{{ t('wageRule.clearAll') }}</button>
        </div>
      </template>

      <template #cell-code="{ row }">
        <div class="md-ident">
          <span class="md-avatar">{{ initial(row.name) }}</span>
          <div><b>{{ row.name }}</b><small><code>{{ row.code }}</code></small></div>
        </div>
      </template>
      <template #cell-scope="{ row }">{{ scopeName(row) }}</template>
      <template #cell-value="{ row }">
        <span class="md-num">{{ valueText(row) }}</span>
        <span v-if="row.value_type === 'choice'" class="md-muted" :title="t('wageRule.options', { list: row.allowed_values.join(', ') })">
          · {{ t('wageRule.optionsShort', { n: row.allowed_values.length }) }}</span>
      </template>
      <template #cell-effective_from="{ row }">
        <span class="md-muted">{{ periodText(row) }}</span>
      </template>
      <template #cell-status="{ row }">
        <MdBadge :tone="statusTone(row)">{{ t(`wageRule.status.${statusOf(row)}`) }}</MdBadge>
        <MdBadge v-if="isUndecided(row)" tone="warning">{{ t('wageRule.undecided') }}</MdBadge>
      </template>
      <template #cell-notes="{ row }"><span class="md-muted">{{ row.notes || '—' }}</span></template>
      <template #cell-updated_at="{ row }">
        <span class="md-muted">{{ formatDate(row.updated_at) }}<template v-if="row.updated_by || row.created_by"> · {{ userName(row.updated_by || row.created_by) }}</template></span>
      </template>

      <template v-if="canWrite" #actions="{ row }">
        <button type="button" class="md-icon-btn" :aria-label="t('wageRule.versionAria', { name: row.name })" :title="t('wageRule.newVersion')" @click="openVersion(row)"><MdIcon name="layers" /></button>
        <button type="button" class="md-icon-btn" :aria-label="t('wageRule.editAria', { name: row.name })" @click="openEdit(row)"><MdIcon name="edit" /></button>
        <button type="button" class="md-icon-btn md-icon-btn--danger" :aria-label="t('wageRule.deleteAria', { name: row.name })" @click="confirmDelete(row)"><MdIcon name="trash" /></button>
      </template>

      <template #card="{ row }">
        <div class="md-card__top">
          <span class="md-avatar">{{ initial(row.name) }}</span>
          <div style="flex: 1"><b class="md-strong">{{ row.name }}</b><div class="md-muted" style="font-size: 12px"><code>{{ row.code }}</code></div></div>
          <MdBadge :tone="statusTone(row)">{{ t(`wageRule.status.${statusOf(row)}`) }}</MdBadge>
        </div>
        <div class="md-card__grid">
          <div>{{ t('wageRule.col.value') }}<b>{{ valueText(row) }}</b></div>
          <div>{{ t('wageRule.col.scope') }}<b>{{ scopeName(row) }}</b></div>
          <div>{{ t('wageRule.col.period') }}<b>{{ periodText(row) }}</b></div>
          <div>{{ t('wageRule.col.notes') }}<b>{{ row.notes || '—' }}</b></div>
        </div>
      </template>
    </MdDataTable>

    <WageRuleForm :visible="showForm" :mode="formMode" :item="editing" :works="works" :units="units" :submitting="submitting"
      :error="actionError || ''" @submit="save" @cancel="closeForm" />

    <MdConfirm :open="!!deleteTarget" :title="t('wageRule.confirmTitle')" :busy="submitting" :error="deleteError" @cancel="closeDelete" @confirm="remove">
      <template v-if="deleteTarget">
        {{ t('wageRule.confirmBefore') }} <b>{{ deleteTarget.name }}</b> ({{ periodText(deleteTarget) }}) {{ t('wageRule.confirmAfter') }}
      </template>
    </MdConfirm>
  </MdPage>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { currentIntlLocale } from '../../../../i18n'
import WageRuleForm from './WageRuleForm.vue'
import { createWageRule, deleteWageRule, isUndecided, listTypeOfUnits, listTypeOfWork, listWageRules, ruleStatus, updateWageRule } from '../model'
import { useToast } from '../../../../utils/toast'
import { useUserNames } from '../../../../auth/useUserNames'
import { useCanManageMasterData } from '../../../../auth/useMasterAccess'
import { MdPage, MdKpi, MdBarChart, MdDataTable, MdDropdown, MdBadge, MdConfirm, MdIcon } from '../../../shared/masterdata-ui'

// Aturan perhitungan upah. Owner/Admin boleh mengubah; peran lain hanya melihat
// (server tetap memeriksa). Ubah aturan ke depan dengan "Versi baru" agar upah
// hari yang sudah lewat tetap memakai aturan lamanya.
const { t } = useI18n()
const canWrite = useCanManageMasterData()
const { userName } = useUserNames()
const { show: showToast } = useToast()

const STATUSES = ['current', 'upcoming', 'history']
const STATUS_COLOR = { current: 'var(--success)', upcoming: 'var(--info, #3b82f6)', history: '#94a3b8' }
const columns = computed(() => [
  { key: 'code', label: t('wageRule.col.rule'), sortValue: (r) => `${r.name}` },
  { key: 'scope', label: t('wageRule.col.scope'), sortValue: (r) => scopeName(r) },
  { key: 'value', label: t('wageRule.col.value'), sortValue: (r) => r.value_number ?? r.value_text ?? '' },
  { key: 'effective_from', label: t('wageRule.col.period') },
  { key: 'status', label: t('wageRule.col.status'), sortValue: (r) => STATUSES.indexOf(statusOf(r)) },
  { key: 'notes', label: t('wageRule.col.notes'), sortable: false },
  { key: 'updated_at', label: t('wageRule.col.updatedAt') }
])

const table = ref(null)
const rows = ref([]); const works = ref([]); const units = ref([])
const loading = ref(false); const submitting = ref(false)
const error = ref(null); const actionError = ref(null); const deleteError = ref('')
const search = ref(''); const filterScope = ref([]); const filterStatus = ref([]); const filterUndecided = ref(false)
const showForm = ref(false); const formMode = ref('create'); const editing = ref(null); const deleteTarget = ref(null)

const statusOf = (r) => ruleStatus(r)
const statusTone = (r) => ({ current: 'success', upcoming: 'info', history: 'neutral' })[statusOf(r)]
const scopeName = (r) => r.tow_id ? (r.tow_name || works.value.find((w) => Number(w.id) === Number(r.tow_id))?.name || `#${r.tow_id}`) : t('wageRule.allWork')
const unitName = (id) => units.value.find((u) => Number(u.id) === Number(id))?.name || ''
const fmtNum = (n) => Number(n).toLocaleString(currentIntlLocale(), { maximumFractionDigits: 4 })
function valueText(r) {
  if (r.value_type === 'number') return `${fmtNum(r.value_number)}${r.unit_id ? ` ${unitName(r.unit_id) || r.unit_name || ''}` : ''}`.trim()
  if (r.value_type === 'boolean') return r.value_text === 'true' ? t('wageRule.yes') : t('wageRule.no')
  return r.value_text ?? '—'
}
const fmtDay = (d) => d ? new Date(`${d}T00:00:00`).toLocaleDateString(currentIntlLocale(), { day: 'numeric', month: 'short', year: 'numeric' }) : ''
function periodText(r) {
  const from = r.effective_from && r.effective_from > '2000-01-01' ? fmtDay(r.effective_from) : t('wageRule.sinceStart')
  return r.effective_to ? t('wageRule.periodRange', { from, to: fmtDay(r.effective_to) }) : t('wageRule.periodOpen', { from })
}
const formatDate = (value) => value ? String(value).replace(/\.\d+/, '').replace('T', ' ').replace('Z', '') : '-'
const initial = (name) => String(name || '#').trim().charAt(0).toUpperCase() || '#'

const ruleKeys = computed(() => new Set(rows.value.map((r) => `${r.code}|${r.tow_id ?? ''}`)).size)
const countStatus = (s) => rows.value.filter((r) => statusOf(r) === s).length
const undecidedCount = computed(() => rows.value.filter((r) => isUndecided(r) && statusOf(r) !== 'history').length)

const scopeKeys = computed(() => [...new Set(rows.value.map((r) => String(r.tow_id ?? '')))])
const scopeFilterOptions = computed(() => scopeKeys.value.map((k) => ({
  value: k, label: k ? scopeName({ tow_id: Number(k) }) : t('wageRule.allWork'),
  count: rows.value.filter((r) => String(r.tow_id ?? '') === k).length
})))
const statusFilterOptions = computed(() => STATUSES.map((s) => ({ value: s, label: t(`wageRule.status.${s}`), count: countStatus(s) })))

const filteredRows = computed(() => {
  const q = search.value.toLowerCase()
  return rows.value.filter((r) =>
    (!q || `${r.code} ${r.name} ${r.description || ''} ${r.notes || ''} ${scopeName(r)} ${valueText(r)}`.toLowerCase().includes(q)) &&
    (!filterScope.value.length || filterScope.value.includes(String(r.tow_id ?? ''))) &&
    (!filterStatus.value.length || filterStatus.value.includes(statusOf(r))) &&
    (!filterUndecided.value || isUndecided(r))
  )
})

const chips = computed(() => {
  const c = []
  const drop = (f, v) => () => (f.value = f.value.filter((x) => x !== v))
  if (search.value) c.push({ key: 'q', label: `“${search.value}”`, remove: () => (search.value = '') })
  filterScope.value.forEach((v) => c.push({ key: `s-${v}`, label: v ? scopeName({ tow_id: Number(v) }) : t('wageRule.allWork'), remove: drop(filterScope, v) }))
  filterStatus.value.forEach((v) => c.push({ key: `st-${v}`, label: t(`wageRule.status.${v}`), remove: drop(filterStatus, v) }))
  if (filterUndecided.value) c.push({ key: 'und', label: t('wageRule.undecided'), remove: () => (filterUndecided.value = false) })
  return c
})

function clearAll() { search.value = ''; filterScope.value = []; filterStatus.value = []; filterUndecided.value = false }
const onlyStatus = (s) => filterStatus.value.length === 1 && filterStatus.value[0] === s
function quickStatus(s) { filterStatus.value = onlyStatus(s) ? [] : [s] }
// Kartu "Riwayat & akan datang" menghitung keduanya, jadi filternya juga keduanya.
const onlyNotCurrent = computed(() => filterStatus.value.length === 2 && ['upcoming', 'history'].every((s) => filterStatus.value.includes(s)))
function quickNotCurrent() { filterStatus.value = onlyNotCurrent.value ? [] : ['upcoming', 'history'] }
function toggleScope(k) { filterScope.value = filterScope.value.includes(k) ? filterScope.value.filter((x) => x !== k) : [...filterScope.value, k] }

// Diagram: jumlah versi per lingkup pekerjaan, bertumpuk menurut status.
const bars = computed(() => scopeKeys.value
  .map((k) => {
    const inScope = rows.value.filter((r) => String(r.tow_id ?? '') === k)
    const label = k ? scopeName({ tow_id: Number(k) }) : t('wageRule.allWork')
    const n = (s) => inScope.filter((r) => statusOf(r) === s).length
    return {
      key: k, label,
      ariaLabel: t('wageRule.barAria', { label, n: inScope.length, c: n('current'), u: n('upcoming'), h: n('history') }),
      segments: STATUSES.map((s) => ({ value: n(s), color: STATUS_COLOR[s] }))
    }
  })
  .sort((a, b) => String(a.label).localeCompare(String(b.label), 'id')))

async function load() {
  loading.value = true; error.value = null
  try {
    const [r, w, u] = await Promise.all([listWageRules(), listTypeOfWork(), listTypeOfUnits()])
    rows.value = r.data; works.value = w; units.value = u
  } catch (err) {
    error.value = err?.message || t('wageRule.loadFailed')
  } finally {
    loading.value = false
  }
}
function open(mode, row) { formMode.value = mode; editing.value = row ? { ...row } : null; actionError.value = null; showForm.value = true }
const openCreate = () => open('create')
const openEdit = (row) => open('edit', row)
const openVersion = (row) => open('version', row)
function closeForm() { showForm.value = false; editing.value = null }
async function save(payload) {
  submitting.value = true; actionError.value = null
  try {
    if (formMode.value === 'edit') { await updateWageRule(editing.value.id, payload); showToast(t('wageRule.toastUpdated')) }
    else { await createWageRule(payload); showToast(formMode.value === 'version' ? t('wageRule.toastVersion') : t('wageRule.toastCreated')) }
    closeForm(); await load()
  } catch (err) {
    actionError.value = err?.message || t('wageRule.saveFailed')
  } finally {
    submitting.value = false
  }
}
function confirmDelete(row) { deleteTarget.value = row; deleteError.value = '' }
function closeDelete() { deleteTarget.value = null; deleteError.value = '' }
async function remove() {
  if (!deleteTarget.value) return
  submitting.value = true; deleteError.value = ''
  try {
    await deleteWageRule(deleteTarget.value.id)
    deleteTarget.value = null
    showToast(t('wageRule.toastDeleted'))
    await load()
  } catch (err) {
    deleteError.value = err?.message || t('wageRule.deleteFailed')
  } finally {
    submitting.value = false
  }
}
onMounted(load)
</script>
