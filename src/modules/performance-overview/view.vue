<template>
  <div class="h-screen flex bg-transparent max-[920px]:flex-col">
    <BaseSidebar :items="navigation" :user="user" />
    <div class="flex-1 min-w-0 flex flex-col overflow-hidden">
      <BaseHeader :eyebrow="t('performance.eyebrow')" :title="t('nav.performanceOverview')" :notifications="0" :user="user" :on-logout="logoutFromKeycloak" />
      <main class="flex-1 min-w-0 p-6 overflow-y-auto max-[920px]:p-4.5">
        <MdPage :title="t('nav.performanceOverview')" :description="t('performance.subtitle')" :crumb="t('performance.eyebrow')">
          <template #actions>
            <div class="po-period" role="group" :aria-label="t('performance.filters.month')">
              <button type="button" class="md-btn po-step" :aria-label="t('performance.ov.prev')" @click="shift(-1)">‹</button>
              <MdDropdown v-model="month" :label="t('performance.filters.month')" :options="monthOptions" />
              <MdDropdown v-model="year" :label="t('performance.filters.year')" :options="yearOptions" />
              <button type="button" class="md-btn po-step" :aria-label="t('performance.ov.next')" :disabled="isCurrentMonth" @click="shift(1)">›</button>
            </div>
            <button type="button" class="md-btn" :disabled="loading" @click="load"><MdIcon name="refresh" />{{ t('performance.ov.reload') }}</button>
          </template>

          <div class="md-kpis">
            <MdKpi icon="users" tone="brand" :label="t('performance.ov.kpiWorkers')" :value="activeRows.length"
              :sub="t('performance.ov.kpiWorkersSub', { n: workers.length })" />
            <MdKpi icon="calendar" tone="success" :label="t('performance.ov.kpiDays')" :value="totalWorkDays"
              :sub="t('performance.ov.kpiDaysSub', { n: activeDates })" />
            <MdKpi icon="star" tone="info" :label="t('performance.ov.kpiAvg')" :value="avgDays" :sub="t('performance.ov.kpiAvgSub')" />
            <MdKpi icon="clock" tone="warning" :label="t('performance.ov.kpiWaiting')" :value="waitingTotal" :sub="t('performance.ov.kpiWaitingSub')" />
          </div>

          <MdBarChart
            v-if="!loading && totalWorkDays"
            :title="t('performance.ov.chartTitle')"
            :subtitle="t('performance.ov.chartSub')"
            :legend="legend"
            :bars="bars"
            :selected="day ? [day] : []"
            @toggle="(k) => (day = day === k ? '' : k)" />

          <MdDataTable
            :columns="columns"
            :rows="tableRows"
            :total-rows="activeRows.length"
            :loading="loading"
            :error="error"
            row-key="user_id"
            :entity-label="t('performance.ov.entity')"
            empty-icon="users"
            :empty-text="t('performance.ov.empty')"
            initial-sort="workDays"
            :initial-dir="-1"
            :aria-label="t('performance.ov.tableAria')"
            @retry="load"
            @clear-filters="clearFilters">
            <template #toolbar>
              <label class="md-search">
                <MdIcon name="search" />
                <input v-model.trim="search" type="search" :placeholder="t('performance.ov.search')" :aria-label="t('performance.ov.searchLabel')" />
              </label>
              <MdDropdown v-model="groupFilter" :label="t('performance.ov.group')" :options="groupOptions" :all-text="t('performance.ov.all')" />
              <div v-if="day" class="md-chips">
                <button type="button" class="md-chip" @click="day = ''">{{ t('performance.ov.dayChip', { date: fmtDay(day) }) }}<MdIcon name="x" :size="14" :stroke="2.4" /></button>
              </div>
            </template>

            <template #cell-name="{ row }">
              <div class="po-who">
                <span class="po-avatar" aria-hidden="true">{{ initials(row) }}</span>
                <span class="po-who__txt"><b>{{ workerName(row) }}</b><small>{{ row.jabatan || '—' }}</small></span>
              </div>
            </template>
            <template v-for="g in groupCols" :key="colKey(g)" #[`cell-${colKey(g)}`]="{ row }">
              <span v-if="row.byGroup[g.id]" class="po-pill" :style="{ '--c': colorOf(g) }">{{ row.byGroup[g.id] }}</span>
              <span v-else class="md-muted">–</span>
            </template>
            <template #cell-workDays="{ row }">
              <div class="po-total">
                <div class="po-stack" aria-hidden="true">
                  <i v-for="g in groupCols.filter((x) => row.byGroup[x.id])" :key="colKey(g)"
                    :style="{ width: `${(row.byGroup[g.id] / maxGroupSum) * 100}%`, background: colorOf(g) }" />
                </div>
                <b class="md-num">{{ t('performance.table.days', { n: row.workDays }, row.workDays) }}</b>
              </div>
            </template>
            <template #cell-waiting="{ row }">
              <MdBadge v-if="row.waiting" tone="warning">{{ row.waiting }}</MdBadge>
              <span v-else class="md-muted">–</span>
            </template>
            <template v-if="canViewProfiles" #actions="{ row }">
              <button type="button" class="md-btn md-btn--sm" @click="openWorker(row)"><MdIcon name="eye" />{{ t('performance.view') }}</button>
            </template>
          </MdDataTable>

          <p class="po-note"><MdIcon name="info" :size="14" />{{ t('performance.ov.note') }}</p>
        </MdPage>
      </main>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import BaseHeader from '../shared/header'
import BaseSidebar from '../shared/sidebar'
import { MdPage, MdKpi, MdBarChart, MdDataTable, MdDropdown, MdBadge, MdIcon } from '../shared/masterdata-ui'
import { logoutFromKeycloak, profileToUser, getAuthenticatedUser } from '../../auth/keycloak'
import { useAppStore } from '../../stores'
import { navigation as sharedNavigation } from '../shared/navigation'
import { currentIntlLocale } from '../../i18n'
import userManagementService from '../user-management/services/userManagementService'
import { REPORT_APPROVED, buildWorkerPerformanceRows, getDefaultPerformancePeriod, getPerformanceMonths, performanceColumns, periodLaborRows } from './model'

const props = defineProps({ controller: { type: Object, required: true } })
const { t, locale } = useI18n()
const appStore = useAppStore()
const router = useRouter()
const user = computed(() => profileToUser(appStore.profile) || getAuthenticatedUser())
const navigation = sharedNavigation

// Warna tetap per urutan kelompok (sama dengan palet popup upah).
const PALETTE = ['#3e95cd', '#3cba9f', '#e07b39', '#8e5ea2', '#c45850', '#f2a93b', '#5b8c5a', '#7a7a7a']

const today = getDefaultPerformancePeriod()
const month = ref(today.month)
const year = ref(today.year)
const loading = ref(false)
const error = ref('')
const workers = ref([])
const laborRows = ref([])
const groups = ref([])
const canViewProfiles = ref(false)
const search = ref('')
const groupFilter = ref(null)
const day = ref('')

const isCurrentMonth = computed(() => year.value === today.year && month.value === today.month)
const monthOptions = computed(() => { void locale.value; return getPerformanceMonths().map((label, i) => ({ value: i + 1, label })) })
const yearOptions = computed(() => Array.from({ length: 6 }, (_, i) => ({ value: today.year - i, label: String(today.year - i) })))
function shift(step) {
  const d = new Date(year.value, month.value - 1 + step, 1)
  year.value = d.getFullYear(); month.value = d.getMonth() + 1; day.value = ''
}

const periodRows = computed(() => periodLaborRows(laborRows.value, month.value, year.value))
const approvedRows = computed(() => periodRows.value.filter((r) => r.isAccept === REPORT_APPROVED))
const groupCols = computed(() => performanceColumns(groups.value, approvedRows.value))
const colKey = (g) => `g_${g.id || 'other'}`
const groupName = (g) => g.name ?? t('performance.ov.other')
const colorOf = (g) => (g.id ? PALETTE[groups.value.findIndex((x) => x.id === g.id) % PALETTE.length] : '#9aa0a6')
const legend = computed(() => groupCols.value.map((g) => ({ label: groupName(g), color: colorOf(g) })))

// Baris tabel: bila tanggal dipilih di grafik, hanya laporan tanggal itu yang dihitung.
const sourceRows = computed(() => day.value ? laborRows.value.filter((r) => r.date === day.value) : laborRows.value)
const allRows = computed(() => buildWorkerPerformanceRows(workers.value, sourceRows.value, month.value, year.value, groups.value))
const activeRows = computed(() => allRows.value.filter((r) => r.workDays > 0 || r.waiting > 0))
const tableRows = computed(() => {
  const q = search.value.toLowerCase()
  return activeRows.value
    .filter((r) => !q || `${workerName(r)} ${r.jabatan || ''}`.toLowerCase().includes(q))
    .filter((r) => groupFilter.value == null || r.byGroup[groupFilter.value === 'other' ? '' : groupFilter.value])
})
const totalWorkDays = computed(() => activeRows.value.reduce((s, r) => s + r.workDays, 0))
const waitingTotal = computed(() => activeRows.value.reduce((s, r) => s + r.waiting, 0))
const activeDates = computed(() => new Set(approvedRows.value.filter((r) => !day.value || r.date === day.value).map((r) => r.date)).size)
const avgDays = computed(() => {
  const n = activeRows.value.filter((r) => r.workDays > 0).length
  return n ? (totalWorkDays.value / n).toLocaleString(currentIntlLocale(), { maximumFractionDigits: 1 }) : '0'
})
const maxGroupSum = computed(() => Math.max(1, ...activeRows.value.map((r) => Object.values(r.byGroup).reduce((s, v) => s + v, 0))))
const groupOptions = computed(() => groupCols.value.map((g) => ({ value: g.id || 'other', label: groupName(g) })))

const columns = computed(() => [
  { key: 'name', label: t('performance.ov.worker'), sortValue: (r) => workerName(r).toLowerCase() },
  ...groupCols.value.map((g) => ({ key: colKey(g), label: groupName(g), align: 'right', sortValue: (r) => r.byGroup[g.id] || 0 })),
  { key: 'workDays', label: t('performance.ov.total'), sortValue: (r) => r.workDays },
  { key: 'waiting', label: t('performance.ov.waiting'), align: 'right', sortValue: (r) => r.waiting }
])

// Grafik harian: jumlah pekerja (unik) per tanggal, ditumpuk per kelompok.
const bars = computed(() => {
  void locale.value
  const days = new Date(year.value, month.value, 0).getDate()
  const known = new Set(groups.value.map((g) => g.id))
  const cell = new Map()
  for (const r of approvedRows.value) {
    const gid = known.has(r.groupId) ? r.groupId : ''
    const k = `${r.date}|${gid}`
    if (!cell.has(k)) cell.set(k, new Set())
    cell.get(k).add(r.userId)
  }
  return Array.from({ length: days }, (_, i) => {
    const date = `${year.value}-${String(month.value).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`
    const segments = groupCols.value.map((g) => ({ value: cell.get(`${date}|${g.id}`)?.size || 0, color: colorOf(g) }))
    const n = new Set(groupCols.value.flatMap((g) => [...(cell.get(`${date}|${g.id}`) || [])])).size
    return { key: date, label: String(i + 1), ariaLabel: t('performance.ov.dayAria', { date: fmtDay(date), n }), segments }
  })
})

function fmtDay(s) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(currentIntlLocale(), { day: 'numeric', month: 'short' })
}
function workerName(row) { return [row.first_name, row.last_name].filter(Boolean).join(' ') || row.email || '—' }
function initials(row) { return workerName(row).split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() }
function clearFilters() { search.value = ''; groupFilter.value = null; day.value = '' }

async function load() {
  loading.value = true
  error.value = ''
  const [dataResult, accessResult] = await Promise.allSettled([
    props.controller.fetchOverview(),
    userManagementService.verifyWorkerProfileAccess()
  ])
  if (dataResult.status === 'fulfilled') {
    workers.value = dataResult.value.workers || []
    laborRows.value = dataResult.value.laborRows || []
    groups.value = dataResult.value.groups || []
  } else {
    error.value = dataResult.reason?.message || t('performance.loadError')
  }
  canViewProfiles.value = accessResult.status === 'fulfilled' && accessResult.value?.canViewWorkerProfiles === true
  loading.value = false
}
onMounted(load)

function openWorker(row) {
  if (!canViewProfiles.value || !row?.user_id) return
  router.push({ path: `/master-data/pekerja/${encodeURIComponent(row.user_id)}`, query: { tab: 'performance' } })
}
</script>

<style scoped>
.po-period { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.po-step { width: 40px; padding: 0; justify-content: center; font-size: 20px; line-height: 1; }
.po-who { display: flex; align-items: center; gap: 10px; min-width: 180px; }
.po-avatar { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; flex: none; background: color-mix(in srgb, var(--brand) 16%, transparent); color: var(--brand); font: 700 12px inherit; font-family: inherit; }
.po-who__txt { display: flex; flex-direction: column; line-height: 1.25; }
.po-who__txt small { color: var(--text-muted); font-size: 12px; }
.po-pill { display: inline-block; min-width: 28px; padding: 2px 8px; border-radius: 999px; text-align: center; font-weight: 600; font-variant-numeric: tabular-nums;
  background: color-mix(in srgb, var(--c) 18%, transparent); color: var(--text); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 45%, transparent); }
.po-total { display: flex; align-items: center; gap: 10px; min-width: 170px; }
.po-stack { display: flex; flex: 1; height: 8px; border-radius: 999px; overflow: hidden; background: var(--surface-muted); }
.po-stack i { display: block; height: 100%; }
.po-note { display: flex; align-items: center; gap: 6px; margin: 4px 2px 0; color: var(--text-muted); font-size: 12px; }
</style>
