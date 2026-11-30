<template>
  <div class="h-screen flex bg-transparent max-[920px]:flex-col">
    <BaseSidebar :items="navigation" :user="user" />
    <div class="flex-1 min-w-0 flex flex-col overflow-hidden">
      <BaseHeader :eyebrow="t('nav.planning')" :title="header.title" :notifications="header.notifications" :user="user" :on-logout="logoutFromKeycloak" />

      <!-- Halaman Perencanaan (prototipe p11: Tabel + Gantt, 29 Nov 2026). -->
      <main class="pl-page flex-1 min-w-0 overflow-y-auto p-6 max-[920px]:p-4.5">
        <PlanningHero :plans="plans" :catalog="catalog" :today="today" :can-write="canWrite" :loading="loading"
          @add="(el) => openForm(null, el)" @plan="openPrefill" />

        <p v-if="!canWrite" class="pl-ro"><MdIcon name="info" :size="16" /> {{ t('planning.readonly') }}</p>
        <PlanningExtensions :items="extensions" :can-write="canWrite" :on-review="(id, d, n) => props.controller.decideExtension(id, d, n)" @reviewed="onExtensionReviewed" />
        <div v-if="fetchError" class="pl-banner" role="alert">
          <MdIcon name="alert" :size="18" /> {{ fetchError }}
          <button type="button" class="md-btn md-btn--sm" @click="loadAll">{{ t('planning.retry') }}</button>
        </div>

        <div v-if="loading" class="md-kpis" aria-busy="true"><div v-for="i in 4" :key="i" class="pl-sk" style="height: 112px" /></div>
        <template v-else-if="!fetchError">
          <div v-if="!plans.length" class="pl-empty">
            <MdIcon name="calendar" :size="34" />
            <h2>{{ t('planning.empty.title') }}</h2>
            <p>{{ t('planning.empty.text') }}</p>
            <button v-if="canWrite" type="button" class="md-btn md-btn--primary" @click="openForm(null, $event.currentTarget)"><MdIcon name="plus" />{{ t('planning.addPlan') }}</button>
          </div>

          <template v-else>
            <div class="md-kpis">
              <MdKpi v-for="k in KPIS" :key="k.key" :icon="k.icon" :tone="k.tone" :label="t(`planning.kpi.${k.key}`)" :value="count(k.fn)"
                :sub="t(`planning.kpi.${k.key}Sub`)" action :pressed="kpi === k.key" @select="kpi = kpi === k.key ? '' : k.key" />
            </div>

            <div class="pl-tabs">
              <div role="tablist" :aria-label="t('planning.tabs.label')" @keydown.left.prevent="toggleView" @keydown.right.prevent="toggleView">
                <button id="pl-tab-table" type="button" role="tab" :aria-selected="view === 'table'" aria-controls="pl-view" :tabindex="view === 'table' ? 0 : -1" @click="view = 'table'"><MdIcon name="list" :size="16" /> {{ t('planning.tabs.table') }}</button>
                <button id="pl-tab-gantt" type="button" role="tab" :aria-selected="view === 'gantt'" aria-controls="pl-view" :tabindex="view === 'gantt' ? 0 : -1" @click="view = 'gantt'"><MdIcon name="calendar" :size="16" /> {{ t('planning.tabs.gantt') }}</button>
              </div>
            </div>

            <div class="pl-filters md-panel">
              <label class="md-search">
                <MdIcon name="search" />
                <input v-model.trim="search" type="search" :placeholder="t('planning.searchPlaceholder')" :aria-label="t('planning.searchAria')" />
              </label>
              <div class="pl-chips" role="group" :aria-label="t('planning.groupFilter')">
                <button type="button" class="pl-fchip" :aria-pressed="!group" @click="group = ''">{{ t('planning.allGroups') }}</button>
                <button v-for="g in GROUP_KEYS" :key="g" type="button" class="pl-fchip" :aria-pressed="group === g" @click="group = group === g ? '' : g">
                  <span class="pl-dot" :style="{ background: groupColor(g) }" />{{ t(`nav.${g}`) }}
                </button>
              </div>
              <button v-if="kpi || search || group" type="button" class="md-btn md-btn--ghost md-btn--sm" @click="clearFilters">{{ t('planning.clearFilters') }}</button>
            </div>

            <section id="pl-view" role="tabpanel" :aria-labelledby="view === 'table' ? 'pl-tab-table' : 'pl-tab-gantt'">
              <div v-if="view === 'table'" class="pl-grid2">
                <MdDataTable :columns="columns" :rows="filtered" :total-rows="plans.length" :entity-label="t('planning.entity')"
                  empty-icon="calendar" :empty-text="t('planning.noMatch')" initial-sort="startDate" :aria-label="t('planning.tableAria')"
                  @clear-filters="clearFilters">
                  <template #cell-jobType="{ row }">
                    <div class="md-ident"><span class="pl-dot pl-dot--lg" :style="{ background: groupColor(row.group) }" aria-hidden="true" />
                      <div><b>{{ row.jobType || '—' }}</b><small>{{ groupName(row) }} · {{ t('planning.sensusShort', { date: fmtShort(row.sensusDate) }) }}</small></div></div>
                  </template>
                  <template #cell-blocks="{ row }">{{ row.blocks.join(', ') || '—' }}</template>
                  <template #cell-startDate="{ row }">{{ fmtRange(row) }}<div class="pl-muted pl-small">{{ t('planning.days', { n: row.days }) }}</div></template>
                  <template #cell-status="{ row }"><MdBadge :tone="STATUS_TONE[row.status]">{{ t(`planning.status.${row.status}`) }}</MdBadge>
                    <div v-if="row.status === 'cancelled' && row.cancelReason" class="pl-muted pl-small pl-cancel-reason" :title="row.cancelReason">{{ row.cancelReason }}</div></template>
                  <template #cell-progress="{ row }">
                    <div class="pl-prog"><span>{{ progressText(row) }}</span>
                      <span v-if="row.progress.total" class="pl-prog__bar" role="img" :aria-label="progressText(row)"><i :style="{ width: `${(row.progress.approved / row.progress.total) * 100}%` }" /></span></div>
                  </template>
                  <template v-if="canWrite" #actions="{ row }">
                    <template v-if="row.status !== 'cancelled'">
                      <button type="button" class="md-icon-btn" :aria-label="t('planning.editAria', { job: row.jobType, plots: row.blocks.join(', ') })" @click="openForm(row, $event.currentTarget)"><MdIcon name="edit" /></button>
                      <button type="button" class="md-icon-btn" :title="t('planning.cancel.action')" :aria-label="t('planning.cancel.aria', { job: row.jobType, plots: row.blocks.join(', ') })" @click="askCancel(row)"><MdIcon name="x" /></button>
                    </template>
                    <button type="button" class="md-icon-btn md-icon-btn--danger" :aria-label="t('planning.deleteAria', { job: row.jobType, plots: row.blocks.join(', ') })" @click="askDelete(row)"><MdIcon name="trash" /></button>
                  </template>
                  <template #card="{ row }">
                    <div class="md-card__top">
                      <span class="pl-dot pl-dot--lg" :style="{ background: groupColor(row.group) }" />
                      <div style="flex: 1"><b class="md-strong">{{ row.jobType || '—' }}</b><div class="md-muted" style="font-size: 12px">{{ t('planning.plots', { list: row.blocks.join(', ') || '—' }) }}</div></div>
                      <MdBadge :tone="STATUS_TONE[row.status]">{{ t(`planning.status.${row.status}`) }}</MdBadge>
                    </div>
                    <div class="md-card__grid">
                      <div>{{ t('planning.col.range') }}<b>{{ fmtRange(row) }}</b></div>
                      <div>{{ t('planning.col.progress') }}<b>{{ progressText(row) }}</b></div>
                    </div>
                  </template>
                </MdDataTable>
                <MdBarChart :title="t('planning.chart.title')" :subtitle="t('planning.chart.subtitle')" :legend="legend" :bars="bars" :selected="group ? [group] : []"
                  @toggle="(k) => (group = group === k ? '' : k)" />
              </div>
              <PlanningGantt v-else-if="filtered.length" :plans="filtered" :today="today" :can-write="canWrite" @edit="(p, el) => openForm(p, el)" @remove="askDelete" />
              <p v-else class="pl-nores" role="status">{{ t('planning.noMatch') }} <button type="button" class="md-btn md-btn--sm" @click="clearFilters">{{ t('planning.clearFilters') }}</button></p>
            </section>
          </template>
        </template>
      </main>
    </div>

    <PlanningForm :open="formOpen" :edit-item="editing" :catalog="catalog" :catalog-loading="catalogLoading" :prefill="prefill" :today="today"
      :on-save="save" @close="closeForm" @saved="loadAll" />

    <MdModal :open="!!cancelling" :title="t('planning.cancel.title')" :subtitle="cancelling ? `${cancelling.jobType} · ${cancelling.blocks.join(', ')} · ${fmtRange(cancelling)}` : ''" size="sm" alert @close="!cancelBusy && (cancelling = null)">
      <div class="pl-cancel-body">
        <p class="pl-muted pl-small" style="margin: 0 0 10px">{{ t('planning.cancel.text') }}</p>
        <label class="pl-cancel-field">
          <span>{{ t('planning.cancel.reason') }} *</span>
          <textarea v-model.trim="cancelReason" rows="3" :maxlength="CANCEL_REASON_MAX" />
        </label>
      </div>
      <template #footer>
        <div v-if="cancelError" class="md-modal__error" style="flex: 1 1 100%; margin-bottom: 4px" role="alert">{{ cancelError }}</div>
        <button type="button" class="md-btn" :disabled="cancelBusy" @click="cancelling = null">{{ t('mdui.cancel') }}</button>
        <button type="button" class="md-btn md-btn--danger" :disabled="cancelBusy || !cancelReason" @click="doCancel"><MdIcon name="x" />{{ t('planning.cancel.confirm') }}</button>
      </template>
    </MdModal>

    <MdConfirm :open="!!deleting" :title="t('planning.delete.title')" :busy="deletingBusy" :error="deleteError" @cancel="deleting = null" @confirm="doDelete">
      <template v-if="deleting">
        {{ t('planning.delete.before') }} <b>{{ deleting.jobType }}</b> ({{ deleting.blocks.join(', ') }}, {{ fmtRange(deleting) }})?
        <br><span class="pl-muted">
          <template v-if="deletingTasks === undefined">{{ t('planning.delete.checking') }}</template>
          <template v-else-if="deletingTasks === null">{{ t('planning.delete.unknown') }}</template>
          <template v-else-if="deletingTasks > 0"><b>{{ t('planning.delete.tasks', { n: deletingTasks }) }}</b></template>
          <template v-else>{{ t('planning.delete.noTasks') }}</template>
        </span>
      </template>
    </MdConfirm>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import BaseHeader from '../shared/header'
import BaseSidebar from '../shared/sidebar'
import PlanningHero from './components/PlanningHero.vue'
import PlanningGantt from './components/PlanningGantt.vue'
import PlanningForm from './components/PlanningForm.vue'
import PlanningExtensions from './components/PlanningExtensions.vue'
import { MdBadge, MdBarChart, MdConfirm, MdDataTable, MdIcon, MdKpi, MdModal } from '../shared/masterdata-ui'
import { logoutFromKeycloak, profileToUser, getAuthenticatedUser } from '../../auth/keycloak'
import { useAppStore } from '../../stores'
import { canManagePlanning } from '../../auth/access'
import { useToast } from '../../utils/toast'
import { currentIntlLocale } from '../../i18n'
import { CANCEL_REASON_MAX, GROUP_KEYS, MIN_DAYS, STATUS_TONE, addDays, daysIncl, isActive, parseKey, planStatus, todayKey } from './planData'
import { groupColor } from './planUi'
import './planning.css'

const props = defineProps({ controller: { type: Object, required: true } })
const { t, locale } = useI18n()
const appStore = useAppStore()
const route = useRoute()
const router = useRouter()
const { show: showToast } = useToast()
const user = computed(() => profileToUser(appStore.profile) || getAuthenticatedUser())
// Owner, Admin, Kepala kebun, Asisten kebun (DEP-01); peran lain hanya melihat.
const canWrite = computed(() => canManagePlanning(user.value))
const navigation = computed(() => props.controller.getNavigation())
const header = computed(() => props.controller.getHeader())

const today = ref(todayKey())
const rawPlans = ref([])
const catalog = ref([])
const loading = ref(true)
const catalogLoading = ref(true)
const fetchError = ref('')
const extensions = ref([])

const plans = computed(() => rawPlans.value.map((p) => ({
  ...p,
  status: planStatus(p, today.value),
  days: p.startDate && p.endDate ? daysIncl(p.startDate, p.endDate) : 0
})))

async function loadAll() {
  today.value = todayKey()
  fetchError.value = ''
  catalogLoading.value = true
  const [plansRes, catRes, extRes] = await Promise.allSettled([props.controller.fetchPlannings(), props.controller.fetchSensusCatalog(), props.controller.fetchExtensions('pending')])
  extensions.value = extRes.status === 'fulfilled' ? extRes.value : []
  if (plansRes.status === 'fulfilled') rawPlans.value = plansRes.value
  else { console.error('[Planning] Gagal memuat rencana:', plansRes.reason); fetchError.value = plansRes.reason?.message || t('planning.loadFailed') }
  if (catRes.status === 'fulfilled') catalog.value = catRes.value
  else console.error('[Planning] Gagal memuat sensus:', catRes.reason)
  loading.value = false
  catalogLoading.value = false
}

// ── Filter (berlaku untuk tab Tabel dan Gantt) ──
const KPIS = [
  { key: 'active', icon: 'calendar', tone: 'info', fn: (p) => isActive(p.status) },
  { key: 'running', icon: 'clock', tone: 'warning', fn: (p) => p.status === 'in_progress' },
  { key: 'late', icon: 'alert', tone: 'danger', fn: (p) => p.status === 'late' },
  { key: 'noTasks', icon: 'users', tone: 'brand', fn: (p) => isActive(p.status) && !p.progress.total }
]
const kpi = ref('')
const search = ref('')
const group = ref('')
const view = ref('table')
const count = (fn) => plans.value.filter(fn).length
function clearFilters() { kpi.value = ''; search.value = ''; group.value = '' }
function toggleView() { view.value = view.value === 'table' ? 'gantt' : 'table'; document.getElementById(`pl-tab-${view.value}`)?.focus() }

const filtered = computed(() => {
  const k = KPIS.find((x) => x.key === kpi.value)
  const q = search.value.toLowerCase()
  return plans.value.filter((p) => (!k || k.fn(p)) && (!group.value || p.group === group.value) &&
    (!q || [p.jobType, p.blocks.join(' '), p.notes, p.sensusId, p.sensusDescription].some((v) => String(v || '').toLowerCase().includes(q))))
})

// ── Tabel & diagram ──
const STATUSES = ['planned', 'in_progress', 'late', 'done', 'cancelled']
const STATUS_COLOR = { planned: 'var(--info)', in_progress: 'var(--warning)', late: 'var(--danger)', done: 'var(--success)', cancelled: 'var(--text-muted)' }
const columns = computed(() => [
  { key: 'jobType', label: t('planning.col.job') },
  { key: 'blocks', label: t('planning.col.plots'), sortValue: (r) => r.blocks.join(',') },
  { key: 'startDate', label: t('planning.col.range') },
  { key: 'status', label: t('planning.col.status'), sortValue: (r) => STATUSES.indexOf(r.status) },
  { key: 'progress', label: t('planning.col.progress'), sortValue: (r) => (r.progress.total ? r.progress.approved / r.progress.total : -1) }
])
const legend = computed(() => STATUSES.map((s) => ({ label: t(`planning.status.${s}`), color: STATUS_COLOR[s] })))
const bars = computed(() => GROUP_KEYS.map((g) => {
  const ps = plans.value.filter((p) => p.group === g)
  return {
    key: g,
    label: t(`nav.${g}`),
    ariaLabel: t('planning.chart.barAria', { group: t(`nav.${g}`), n: ps.length }),
    segments: STATUSES.map((s) => ({ value: ps.filter((p) => p.status === s).length, color: STATUS_COLOR[s] }))
  }
}))

const fmt = (k, o) => (k ? parseKey(k).toLocaleDateString(currentIntlLocale(), o) : '—')
const fmtShort = (k) => (void locale.value, fmt(k, { day: 'numeric', month: 'short' }))
const fmtRange = (p) => (void locale.value, `${fmt(p.startDate, { day: 'numeric', month: 'short' })} – ${fmt(p.endDate, { day: 'numeric', month: 'short', year: 'numeric' })}`)
const progressText = (p) => (p.progress.total ? t('planning.progress', { a: p.progress.approved, n: p.progress.total }) : t('planning.noAssignment'))
const groupName = (p) => (p.group ? t(`nav.${p.group}`) : p.groupOfWork || '—')

// ── Formulir ──
const formOpen = ref(false)
const editing = ref(null)
const prefill = ref(null)
let lastTrigger = null
function openForm(plan, trigger) {
  if (!canWrite.value || plan?.status === 'cancelled') return
  lastTrigger = trigger || document.activeElement
  editing.value = plan
  prefill.value = null
  formOpen.value = true
}
// Pintasan "Rencanakan": rincian terpilih, mulai besok, durasi minimum.
function openPrefill({ sensusId, detailId, trigger }) {
  if (!canWrite.value) return
  const start = addDays(today.value, 1)
  lastTrigger = trigger
  editing.value = null
  prefill.value = { sensusId, detailId, startDate: start, endDate: addDays(start, MIN_DAYS - 1) }
  formOpen.value = true
}
function closeForm() {
  formOpen.value = false
  editing.value = null
  prefill.value = null
  lastTrigger?.focus?.()
}
async function save(id, payload) {
  if (id) {
    await props.controller.editPlanning(id, payload)
    showToast(t('planning.updated'))
  } else {
    await props.controller.savePlanning(payload)
    showToast(t('planning.created'))
  }
}

// ── Batalkan (alasan wajib; rencana tetap tersimpan, rincian sensus terbuka lagi) ──
const cancelling = ref(null)
const cancelReason = ref('')
const cancelBusy = ref(false)
const cancelError = ref('')
function askCancel(plan) {
  if (!canWrite.value) return
  cancelling.value = plan
  cancelReason.value = ''
  cancelError.value = ''
}
async function doCancel() {
  if (!cancelling.value || !cancelReason.value) return
  cancelBusy.value = true
  cancelError.value = ''
  try {
    await props.controller.cancelPlan(cancelling.value.id, cancelReason.value)
    cancelling.value = null
    showToast(t('planning.cancel.done'))
    await loadAll()
  } catch (err) {
    cancelError.value = err?.message || t('planning.cancel.failed')
  } finally {
    cancelBusy.value = false
  }
}
async function onExtensionReviewed(decision) {
  showToast(t(decision === 'approve' ? 'planning.ext.approved' : 'planning.ext.rejected'))
  await loadAll()
}

// ── Hapus ──
const deleting = ref(null)
const deletingTasks = ref(undefined)
const deletingBusy = ref(false)
const deleteError = ref('')
async function askDelete(plan) {
  deleting.value = plan
  deleteError.value = ''
  deletingTasks.value = undefined
  try { deletingTasks.value = await props.controller.countTasks(plan.id) } catch { deletingTasks.value = null }
}
async function doDelete() {
  if (!deleting.value) return
  deletingBusy.value = true
  deleteError.value = ''
  try {
    await props.controller.removePlanning(deleting.value.id)
    deleting.value = null
    showToast(t('planning.deleted'))
    await loadAll()
  } catch (err) {
    deleteError.value = err?.message || t('planning.deleteFailed')
  } finally {
    deletingBusy.value = false
  }
}

// Dari Pembersihan/Pemupukan/Panen: ?openDrawer=1&sensusId=&sensusDetailId=&startDate=&endDate=
onMounted(async () => {
  await loadAll()
  const qy = route.query
  if (qy.openDrawer === '1' && qy.sensusId && canWrite.value) {
    editing.value = null
    prefill.value = {
      sensusId: String(qy.sensusId),
      detailId: qy.sensusDetailId ? Number(qy.sensusDetailId) : null,
      startDate: qy.startDate ? String(qy.startDate) : '',
      endDate: qy.endDate ? String(qy.endDate) : ''
    }
    formOpen.value = true
    router.replace({ path: route.path })
  }
})
watch(canWrite, (v) => { if (!v) formOpen.value = false })
</script>
