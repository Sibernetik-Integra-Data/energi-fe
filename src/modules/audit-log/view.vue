<template>
  <div class="h-screen flex bg-transparent max-[920px]:flex-col">
    <BaseSidebar :items="navigation" :user="user" />
    <div class="flex-1 min-w-0 flex flex-col overflow-hidden">
      <BaseHeader :eyebrow="t('auditLog.eyebrow')" :title="t('nav.auditLog')" :notifications="0" :user="user" :on-logout="logoutFromKeycloak" />
      <main class="flex-1 min-w-0 p-6 overflow-y-auto max-[920px]:p-4.5">
        <MdPage :title="t('nav.auditLog')" :description="t('auditLog.subtitle')" :crumb="t('auditLog.eyebrow')">
          <template #actions>
            <button type="button" class="md-btn" :disabled="loading" @click="reload"><MdIcon name="refresh" />{{ t('auditLog.list.reload') }}</button>
          </template>

          <!-- Ringkasan dari kejadian yang sudah dimuat (bukan seluruh periode bila masih ada yang lebih lama). -->
          <div class="md-kpis">
            <MdKpi icon="list" tone="info" :label="t('auditLog.kpi.loaded')" :value="rows.length"
              :sub="hasMore ? t('auditLog.kpi.loadedMore') : t('auditLog.kpi.loadedAll', { n: period })" action :hint="t('auditLog.kpi.showAll')" @select="clearLocal" />
            <MdKpi icon="user" tone="brand" :label="t('auditLog.kpi.byUser')" :value="countActor('user')" :sub="t('auditLog.kpi.byService', { n: countActor('service') })"
              action :pressed="actorKind === 'user'" @select="actorKind = actorKind === 'user' ? '' : 'user'" />
            <MdKpi icon="layers" tone="success" :label="t('auditLog.kpi.topEntity')" :value="topEntity ? topEntity.n : 0"
              :sub="topEntity ? entityLabel(topEntity.key) : t('auditLog.kpi.none')" action :pressed="!!topEntity && filters.entity_type === topEntity.key"
              @select="topEntity && toggleFilter('entity_type', topEntity.key)" />
            <MdKpi icon="alert" tone="warning" :label="t('auditLog.kpi.problems')" :value="problemCount" :sub="t('auditLog.kpi.problemsSub')"
              action :pressed="problemsOnly" @select="problemsOnly = !problemsOnly" />
          </div>

          <MdDataTable
            :columns="columns"
            :rows="filteredRows"
            :total-rows="rows.length"
            :loading="loading && !rows.length"
            :error="error"
            :entity-label="t('auditLog.list.entityLabel')"
            empty-icon="list"
            :empty-text="t('auditLog.list.empty', { n: period })"
            initial-sort="created_at"
            :initial-dir="-1"
            :aria-label="t('auditLog.list.tableAria')"
            @retry="reload"
            @clear-filters="clearAll">
            <template #toolbar>
              <label class="md-search">
                <MdIcon name="search" />
                <input v-model.trim="search" type="search" :placeholder="t('auditLog.list.searchPlaceholder')" :aria-label="t('auditLog.list.searchLabel')" />
              </label>
              <MdDropdown v-model="period" :label="t('auditLog.filter.period')" :options="periodOptions" />
              <MdDropdown v-model="filters.module" :label="t('auditLog.filter.module')" :options="moduleOptions" :all-text="t('auditLog.filter.all')" />
              <MdDropdown v-model="filters.entity_type" :label="t('auditLog.filter.entity')" :options="entityOptions" :all-text="t('auditLog.filter.all')" />
              <MdDropdown v-model="filters.outcome" :label="t('auditLog.filter.outcome')" :options="outcomeOptions" :all-text="t('auditLog.filter.all')" />
              <div class="md-chips">
                <button v-for="c in chips" :key="c.key" type="button" class="md-chip" :aria-label="t('auditLog.filter.remove', { label: c.label })" @click="c.remove()">
                  {{ c.label }}<MdIcon name="x" :size="14" :stroke="2.4" />
                </button>
                <button v-if="chips.length > 1" type="button" class="md-btn md-btn--ghost md-btn--sm" @click="clearAll">{{ t('auditLog.filter.clearAll') }}</button>
              </div>
            </template>

            <template #cell-created_at="{ row }">
              <div class="al-time"><b>{{ formatAuditDate(row.created_at) }}</b><small>{{ relativeTime(row.created_at, now) }}</small></div>
            </template>
            <template #cell-summary="{ row }">
              <div class="md-ident">
                <span class="al-verb" :class="`al-verb--${verbOf(row.action).verb}`"><MdIcon :name="VERB_ICON[verbOf(row.action).verb] || 'info'" :size="15" /></span>
                <div><b>{{ summaryOf(row) }}</b><small><code>{{ row.action }}</code></small></div>
              </div>
            </template>
            <template #cell-module="{ row }"><MdBadge tone="neutral">{{ moduleLabel(row.module) }}</MdBadge></template>
            <template #cell-actor="{ row }">
              <span v-if="row.actor_type === 'user' && row.actor_id" class="al-actor"><MdIcon name="user" :size="14" />{{ userName(row.actor_id) }}</span>
              <span v-else class="md-muted al-actor"><MdIcon name="database" :size="14" />{{ t('auditLog.list.system') }}</span>
            </template>
            <template #cell-outcome="{ row }"><MdBadge :tone="OUTCOME_TONE[row.outcome] || 'neutral'">{{ outcomeLabel(row.outcome) }}</MdBadge></template>

            <template #actions="{ row }">
              <button type="button" class="md-icon-btn" :aria-label="t('auditLog.list.viewAria', { what: summaryOf(row) })" @click="openDetail(row)"><MdIcon name="eye" /></button>
            </template>

            <template #card="{ row }">
              <div class="md-card__top">
                <span class="al-verb" :class="`al-verb--${verbOf(row.action).verb}`"><MdIcon :name="VERB_ICON[verbOf(row.action).verb] || 'info'" :size="15" /></span>
                <div style="flex: 1"><b class="md-strong">{{ summaryOf(row) }}</b><div class="md-muted" style="font-size: 12px">{{ formatAuditDate(row.created_at) }}</div></div>
                <MdBadge :tone="OUTCOME_TONE[row.outcome] || 'neutral'">{{ outcomeLabel(row.outcome) }}</MdBadge>
              </div>
              <div class="md-card__grid">
                <div>{{ t('auditLog.list.module') }}<b>{{ moduleLabel(row.module) }}</b></div>
                <div>{{ t('auditLog.list.actor') }}<b>{{ row.actor_type === 'user' && row.actor_id ? userName(row.actor_id) : t('auditLog.list.system') }}</b></div>
              </div>
            </template>
          </MdDataTable>

          <div v-if="rows.length" class="al-more">
            <span class="md-muted">{{ hasMore ? t('auditLog.list.moreHint', { n: rows.length }) : t('auditLog.list.allLoaded', { n: rows.length, d: period }) }}</span>
            <button v-if="hasMore" type="button" class="md-btn" :disabled="loading" @click="loadMore">
              <MdIcon name="download" />{{ loading ? t('auditLog.list.loading') : t('auditLog.list.loadMore') }}
            </button>
          </div>
        </MdPage>
      </main>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import BaseHeader from '../shared/header'
import BaseSidebar from '../shared/sidebar'
import { logoutFromKeycloak, profileToUser, getAuthenticatedUser } from '../../auth/keycloak'
import { useAppStore } from '../../stores'
import { useUserNames } from '../../auth/useUserNames'
import { navigation as sharedNavigation } from '../shared/navigation'
import { MdPage, MdKpi, MdDataTable, MdDropdown, MdBadge, MdIcon } from '../shared/masterdata-ui'
import {
  AUDIT_BATCH, ENTITY_TYPES, MODULES, OUTCOMES, OUTCOME_TONE, PERIODS, VERB_ICON, entityLabel, formatAuditDate,
  moduleLabel, outcomeLabel, periodRange, relativeTime, summaryOf, verbOf
} from './model'

// Jejak Audit: filter periode/modul/jenis data/hasil dikirim ke server; pencarian,
// kartu ringkasan, dan urutan bekerja pada kejadian yang sudah dimuat.
const props = defineProps({ controller: { type: Object, required: true } })
const { t } = useI18n()
const router = useRouter()
const appStore = useAppStore()
const { userName } = useUserNames()
const user = computed(() => profileToUser(appStore.profile) || getAuthenticatedUser())
const navigation = sharedNavigation

const rows = ref([])
const cursor = ref(null)
const loading = ref(false)
const error = ref('')
const now = ref(new Date())
const period = ref(30)
const filters = reactive({ module: '', entity_type: '', outcome: '' })
const search = ref('')
const actorKind = ref('')
const problemsOnly = ref(false)
const hasMore = computed(() => Boolean(cursor.value))
let range = periodRange(period.value)

const columns = computed(() => [
  { key: 'created_at', label: t('auditLog.list.time') },
  { key: 'summary', label: t('auditLog.list.activity'), sortValue: (r) => summaryOf(r) },
  { key: 'module', label: t('auditLog.list.module'), sortValue: (r) => moduleLabel(r.module) },
  { key: 'actor', label: t('auditLog.list.actor'), sortValue: (r) => (r.actor_type === 'user' ? userName(r.actor_id) : t('auditLog.list.system')) },
  { key: 'outcome', label: t('auditLog.list.outcome'), sortValue: (r) => outcomeLabel(r.outcome) }
])

const periodOptions = computed(() => PERIODS.map((d) => ({ value: d, label: t('auditLog.filter.lastDays', { n: d }) })))
const moduleOptions = computed(() => [{ value: '', label: t('auditLog.filter.all') }, ...MODULES.map((m) => ({ value: m, label: moduleLabel(m) }))])
const entityOptions = computed(() => [{ value: '', label: t('auditLog.filter.all') },
  ...ENTITY_TYPES.map((e) => ({ value: e, label: entityLabel(e) })).sort((a, b) => a.label.localeCompare(b.label, 'id'))])
const outcomeOptions = computed(() => [{ value: '', label: t('auditLog.filter.all') }, ...OUTCOMES.map((o) => ({ value: o, label: outcomeLabel(o) }))])

const PROBLEM = new Set(['failure', 'denied', 'partial', 'unknown'])
const countActor = (kind) => rows.value.filter((r) => (kind === 'user' ? r.actor_type === 'user' : r.actor_type !== 'user')).length
const problemCount = computed(() => rows.value.filter((r) => PROBLEM.has(r.outcome)).length)
const topEntity = computed(() => {
  const counts = new Map()
  rows.value.forEach((r) => counts.set(r.entity_type, (counts.get(r.entity_type) || 0) + 1))
  const [key, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] || []
  return key ? { key, n } : null
})

const filteredRows = computed(() => {
  const q = search.value.toLowerCase()
  return rows.value.filter((r) =>
    (!actorKind.value || (actorKind.value === 'user') === (r.actor_type === 'user')) &&
    (!problemsOnly.value || PROBLEM.has(r.outcome)) &&
    (!q || [summaryOf(r), r.action, r.entity_id, moduleLabel(r.module), r.actor_type === 'user' ? userName(r.actor_id) : t('auditLog.list.system'),
      r.reason_code, r.request_id, r.correlation_id].some((v) => String(v || '').toLowerCase().includes(q)))
  )
})

const chips = computed(() => {
  const c = []
  if (search.value) c.push({ key: 'q', label: `“${search.value}”`, remove: () => (search.value = '') })
  if (filters.module) c.push({ key: 'm', label: moduleLabel(filters.module), remove: () => (filters.module = '') })
  if (filters.entity_type) c.push({ key: 'e', label: entityLabel(filters.entity_type), remove: () => (filters.entity_type = '') })
  if (filters.outcome) c.push({ key: 'o', label: outcomeLabel(filters.outcome), remove: () => (filters.outcome = '') })
  if (actorKind.value) c.push({ key: 'a', label: t('auditLog.kpi.byUser'), remove: () => (actorKind.value = '') })
  if (problemsOnly.value) c.push({ key: 'p', label: t('auditLog.kpi.problems'), remove: () => (problemsOnly.value = false) })
  return c
})

function clearLocal() { search.value = ''; actorKind.value = ''; problemsOnly.value = false }
function clearAll() { clearLocal(); filters.module = ''; filters.entity_type = ''; filters.outcome = '' }
function toggleFilter(key, value) { filters[key] = filters[key] === value ? '' : value }

async function fetchBatch(next) {
  loading.value = true
  error.value = ''
  try {
    const result = await props.controller.fetchEvents({
      limit: AUDIT_BATCH,
      cursor: next ? cursor.value : undefined,
      filters: next ? {} : { ...range, ...filters }
    })
    rows.value = next ? [...rows.value, ...result.rows] : result.rows
    cursor.value = result.meta.next_cursor || null
  } catch (cause) {
    error.value = cause?.message || cause?.error || t('auditLog.list.loadError')
  } finally {
    loading.value = false
  }
}
function reload() { now.value = new Date(); range = periodRange(period.value, now.value); cursor.value = null; fetchBatch(false) }
function loadMore() { if (hasMore.value && !loading.value) fetchBatch(true) }
function openDetail(row) { router.push({ name: 'AuditLogDetail', params: { id: row.id }, query: { created_at: row.created_at } }) }

// Filter server: muat ulang dari awal.
watch([period, () => filters.module, () => filters.entity_type, () => filters.outcome], reload, { immediate: true })
</script>

<style scoped>
.al-time { display: grid; gap: 1px; }
.al-time b { font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.al-time small { font-size: 12px; color: var(--text-muted); }
.al-actor { display: inline-flex; align-items: center; gap: 6px; }
.al-verb { display: inline-grid; place-items: center; width: 32px; height: 32px; flex: 0 0 32px; border-radius: 10px; background: var(--surface-muted); color: var(--text-muted); }
.al-verb--create { background: var(--success-soft, #dcfce7); color: var(--success, #15803d); }
.al-verb--update { background: var(--info-soft, #dbeafe); color: var(--info, #1d4ed8); }
.al-verb--delete { background: var(--danger-soft, #fee2e2); color: var(--danger, #b91c1c); }
.al-verb--file_upload, .al-verb--metadata_create { background: var(--warning-soft, #fef3c7); color: var(--warning, #b45309); }
.al-more { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-top: 12px; font-size: 13px; }
</style>
