<template>
  <div class="relative">
    <!-- Title and filters (stacked, filters below subtitle) -->
    <div class="mb-3">
      <div v-if="title">
        <h2 class="text-[clamp(24px,2.5vw,36px)] font-semibold leading-tight tracking-[-0.04em] text-(--text) m-0 mb-1.5">{{ title }}</h2>
        <p class="text-sm text-(--text-muted) m-0">{{ subtitle }}</p>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-4 gap-2 bg-(--surface-muted) border border-(--border) p-2 rounded-xl items-center">
        <input
          v-model="searchQuery"
          type="text"
          :placeholder="t('sensus.list.searchPlaceholder')"
          class="md:col-span-2 w-full border border-(--border) bg-(--surface) rounded-lg px-3 py-2 text-sm text-(--text) outline-none focus:ring-2 focus:ring-green-200"
        />

        <select
          v-model="sortOrder"
          class="w-full border border-(--border) bg-(--surface) rounded-lg px-3 py-2 text-sm text-(--text) outline-none focus:ring-2 focus:ring-green-200 cursor-pointer"
          :aria-label="t('sensus.list.sort')"
        >
          <option value="newest">{{ t('sensus.list.newest') }}</option>
          <option value="oldest">{{ t('sensus.list.oldest') }}</option>
        </select>

        <select
          v-model="activeStatus"
          class="w-full border border-(--border) bg-(--surface) rounded-lg px-3 py-2 text-sm text-(--text) outline-none focus:ring-2 focus:ring-green-200 cursor-pointer"
          :aria-label="t('sensus.list.filterStatus')"
        >
          <option value="all">{{ t('sensus.list.allStatus', { n: rows.length }) }}</option>
          <option v-for="o in statusOptions" :key="o.key" :value="o.key">{{ statusLabel(o.key) }} ({{ o.count }})</option>
        </select>
      </div>
    </div>

    <!-- Loading state -->
    <div v-if="loading" class="flex justify-center items-center py-16 text-sm text-(--text-muted)">
      {{ t('common.loading') }}
    </div>

    <!-- Error state -->
    <div v-else-if="error" class="flex justify-center items-center py-16 text-sm text-red-600">
      {{ error }}
    </div>

    <!-- Table desktop -->
    <template v-else>
    <!-- Floating open badge (right side) -->
    <div v-if="wipCount > 0" class="sensus-open-badge">{{ wipCount }} {{ t('sensus.status.wip') }}</div>
    <div class="st-wrap sensus-table-wrap max-[920px]:hidden">
      <table class="st">
        <thead>
          <tr>
            <th>{{ t('sensus.list.colId') }}</th>
            <th>{{ t('sensus.record.reporter') }}</th>
            <th>{{ t('sensus.list.colDate') }}</th>
            <th>{{ t('sensus.list.colBlock') }}</th>
            <th>{{ t('sensus.list.colWorkType') }}</th>
            <th>{{ t('sensus.record.colStatus') }}</th>
            <th class="st-col-action">{{ t('sensus.record.colAction') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in paginatedRows" :key="row.id"
            class="st-row" tabindex="0"
            @click="navigateToDetail(row)" @keydown.enter.self="navigateToDetail(row)"
          >
            <td><span class="st-id">{{ row.id }}</span></td>
            <td>
              <div class="st-person">
                <span class="st-avatar" aria-hidden="true">{{ initials(row.worker) }}</span>
                <span class="st-name">{{ row.worker || '—' }}</span>
              </div>
            </td>
            <td class="whitespace-nowrap">
              <div class="st-date">{{ row.date }}</div>
              <div v-if="row.time" class="st-time">{{ row.time }}</div>
            </td>
            <td>
              <div class="st-chips">
                <span v-for="(b, idx) in (row.blocks || []).slice(0, 3)" :key="idx" class="st-block">{{ b }}</span>
                <span v-if="(row.blocks || []).length > 3" class="st-block st-block--more" :title="row.blocks.slice(3).join(', ')">+{{ row.blocks.length - 3 }}</span>
              </div>
            </td>
            <td>
              <div class="st-chips">
                <span v-for="(j, idx) in row.jobTypes" :key="idx" class="st-job" :class="`st-job--${jobTone(j)}`">{{ j }}</span>
                <span v-if="!row.jobTypes || row.jobTypes.length === 0" class="st-muted">—</span>
              </div>
            </td>
            <td><span class="st-status" :class="`st-status--${statusTone(row.status)}`">{{ statusLabel(row.status) }}</span></td>
            <td class="st-col-action">
              <div class="st-actions">
                <button type="button" class="st-icon-btn" :title="t('sensus.record.view')" :aria-label="t('sensus.list.viewAria', { id: row.id })" @click.stop="navigateToDetail(row)">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0" /><circle cx="12" cy="12" r="3" /></svg>
                </button>
              </div>
            </td>
          </tr>
          <tr v-if="paginatedRows.length === 0">
            <td colspan="7">
              <div class="st-empty">
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
                <strong>{{ t('sensus.list.emptyTitle') }}</strong>
                <span>{{ t('sensus.list.emptyBody') }}</span>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Mobile cards -->
    <div class="hidden gap-3 mt-3 max-[920px]:flex max-[920px]:flex-col">
      <div v-if="paginatedRows.length === 0" class="st-empty st-card">
        <strong>{{ t('sensus.list.emptyTitle') }}</strong>
        <span>{{ t('sensus.list.emptyBody') }}</span>
      </div>
      <div v-for="row in paginatedRows" :key="row.id" class="st-card" role="button" tabindex="0"
        @click="navigateToDetail(row)" @keydown.enter.self="navigateToDetail(row)">
        <div class="flex justify-between items-start gap-3">
          <div class="st-person">
            <span class="st-avatar" aria-hidden="true">{{ initials(row.worker) }}</span>
            <div>
              <div class="st-id">{{ row.id }}</div>
              <div class="st-time">{{ row.worker }} • {{ row.date }}{{ row.time ? ', ' + row.time : '' }}</div>
            </div>
          </div>
          <span class="st-status" :class="`st-status--${statusTone(row.status)}`">{{ statusLabel(row.status) }}</span>
        </div>
        <div v-if="row.blocks && row.blocks.length" class="st-chips">
          <span v-for="(b, idx) in row.blocks.slice(0, 4)" :key="'b'+idx" class="st-block">{{ b }}</span>
          <span v-if="row.blocks.length > 4" class="st-block st-block--more">+{{ row.blocks.length - 4 }}</span>
        </div>
        <div class="flex items-end justify-between gap-3">
          <div class="st-chips">
            <span v-for="(j, idx) in row.jobTypes" :key="idx" class="st-job" :class="`st-job--${jobTone(j)}`">{{ j }}</span>
          </div>
          <div class="st-actions">
            <button type="button" class="st-icon-btn" :title="t('sensus.record.view')" :aria-label="t('sensus.list.viewAria', { id: row.id })" @click.stop="navigateToDetail(row)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0" /><circle cx="12" cy="12" r="3" /></svg>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Pagination -->
    <div class="flex items-center justify-between mt-5 gap-4 flex-wrap">
      <p class="text-xs text-(--text-muted) font-medium">
        {{ t('sensus.list.showing', { from: processedRows.length === 0 ? 0 : (currentPage - 1) * pageSize + 1, to: Math.min(currentPage * pageSize, processedRows.length), total: processedRows.length }) }}
      </p>
      <div class="flex items-center gap-2">
        <label class="text-xs text-(--text-muted) font-medium" for="page-size">{{ t('sensus.list.rows') }}</label>
        <select
          id="page-size"
          v-model.number="pageSize"
          class="border border-(--border) bg-(--surface) rounded-lg px-2.5 py-1.5 text-xs text-(--text) outline-none focus:ring-2 focus:ring-green-200 cursor-pointer"
          :aria-label="t('sensus.list.pageSize')"
        >
          <option :value="5">5</option>
          <option :value="10">10</option>
          <option :value="20">20</option>
        </select>
      </div>
    </div>

    <div v-if="totalPages > 1" class="flex items-center justify-end mt-3 gap-4 flex-wrap">
      <nav class="flex items-center gap-1" :aria-label="t('sensus.list.pagination')">
        <!-- Prev -->
        <button
          @click="currentPage--"
          :disabled="currentPage === 1"
          class="flex items-center justify-center w-9 h-9 rounded-lg border border-(--border) bg-(--surface) text-(--text) hover:bg-(--surface-muted) disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-150 cursor-pointer"
          :aria-label="t('sensus.list.prevPage')"
        >
          <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" /></svg>
        </button>

        <!-- Page numbers -->
        <template v-for="(p, i) in visiblePages" :key="i">
          <span v-if="p === '...'" class="flex items-center justify-center w-9 h-9 text-(--text-muted) text-sm select-none">…</span>
          <button
            v-else
            @click="currentPage = p"
            :aria-current="currentPage === p ? 'page' : undefined"
            :class="currentPage === p
              ? 'bg-green-600 text-white border-green-600 shadow-sm shadow-green-200 scale-105'
              : 'bg-(--surface) text-(--text) border-(--border) hover:bg-(--surface-muted)'"
            class="flex items-center justify-center w-9 h-9 rounded-lg border text-sm font-semibold transition-all duration-150 cursor-pointer"
          >{{ p }}</button>
        </template>

        <!-- Next -->
        <button
          @click="currentPage++"
          :disabled="currentPage === totalPages"
          class="flex items-center justify-center w-9 h-9 rounded-lg border border-(--border) bg-(--surface) text-(--text) hover:bg-(--surface-muted) disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-150 cursor-pointer"
          :aria-label="t('sensus.list.nextPage')"
        >
          <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
        </button>
      </nav>
    </div>
    </template>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import '../../shared/dataTable.css'
import { initials, statusTone, jobTone } from '../../shared/dataTable'

const { t } = useI18n()

const router = useRouter()

const props = defineProps({
  rows: { type: Array, default: () => [] },
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  error: { type: String, default: null }
})

const currentPage = ref(1)
const searchQuery = ref('')
const sortOrder = ref('newest')
const activeStatus = ref('all')
const pageSize = ref(10)

const wipCount = computed(() => (props.rows || []).filter(r => r?.status === 'wip').length)

// Pilihan status dibangun dari data yang ada (mis. "open" = Terbuka), urut sesuai STATUS_KEYS.
const statusOptions = computed(() => {
  const counts = new Map()
  for (const r of props.rows || []) {
    const s = (r?.status || 'draft').toLowerCase()
    counts.set(s, (counts.get(s) || 0) + 1)
  }
  const rank = (k) => { const i = STATUS_KEYS.indexOf(k); return i < 0 ? 99 : i }
  return [...counts].sort((a, b) => rank(a[0]) - rank(b[0])).map(([key, count]) => ({ key, count }))
})

const filteredByStatusRows = computed(() => {
  const all = props.rows || []
  if (activeStatus.value === 'all') return all
  return all.filter(r => (r?.status || 'draft').toLowerCase() === activeStatus.value)
})

const searchedRows = computed(() => {
  const keyword = searchQuery.value.trim().toLowerCase()
  if (!keyword) return filteredByStatusRows.value

  return filteredByStatusRows.value.filter((row) => {
    const haystack = [
      row.id,
      row.worker,
      row.date,
      row.time,
      row.status,
      ...(row.blocks || []),
      ...(row.jobTypes || [])
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()

    return haystack.includes(keyword)
  })
})

function sortWeight(row) {
  const combined = [row?.date, row?.time].filter(Boolean).join(' ')
  const parsed = new Date(combined)
  if (!Number.isNaN(parsed.getTime())) return parsed.getTime()
  if (Number.isFinite(row?.numericId)) return Number(row.numericId)
  const idNumber = Number(String(row?.id || '').replace(/\D/g, ''))
  if (Number.isFinite(idNumber)) return idNumber
  return 0
}

const processedRows = computed(() => {
  const copy = [...searchedRows.value]
  copy.sort((a, b) => {
    const diff = sortWeight(a) - sortWeight(b)
    return sortOrder.value === 'oldest' ? diff : -diff
  })
  return copy
})

const totalPages = computed(() => Math.max(1, Math.ceil(processedRows.value.length / pageSize.value)))

const paginatedRows = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  return processedRows.value.slice(start, start + pageSize.value)
})

const visiblePages = computed(() => {
  const total = totalPages.value
  const cur = currentPage.value
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = []
  pages.push(1)
  if (cur > 3) pages.push('...')
  for (let i = Math.max(2, cur - 1); i <= Math.min(total - 1, cur + 1); i++) pages.push(i)
  if (cur < total - 2) pages.push('...')
  pages.push(total)
  return pages
})

watch(() => props.rows, () => { currentPage.value = 1 })
watch([searchQuery, sortOrder, activeStatus, pageSize], () => { currentPage.value = 1 })
watch(totalPages, (value) => {
  if (currentPage.value > value) currentPage.value = value
})

function navigateToDetail(row) {
  if (row.numericId) {
    router.push(`/sensus/${row.numericId}`)
  }
}

const STATUS_KEYS = ['done', 'wip', 'draft', 'submitted', 'verified', 'open']

function statusLabel(status) {
  const s = (status || '').toLowerCase()
  if (STATUS_KEYS.includes(s)) return t(`sensus.status.${s}`)
  return status || t('sensus.status.draft')
}


</script>

<style scoped>
.sensus-open-badge {
  position: absolute;
  top: 12px;
  right: 24px;
  background: #f59e0b;
  color: #fff;
  font-weight: 700;
  padding: 8px 12px;
  border-radius: 999px;
  box-shadow: 0 6px 18px rgba(15,23,42,0.08);
  z-index: 10;
  font-size: 13px;
}
@media (max-width: 920px) {
  .sensus-open-badge { display: none; }
}
</style>
