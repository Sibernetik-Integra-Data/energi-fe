<template>
  <MdPage :title="t('notificationType.title')" :description="t('notificationType.description')">
    <div class="md-kpis">
      <MdKpi icon="layers" tone="info" :label="t('notificationType.kpi.total')" :value="rows.length" :sub="t('notificationType.kpi.totalSub')" action :hint="t('notificationType.showAll')" @select="clearAll" />
      <MdKpi icon="check" tone="success" :label="t('notificationType.kpi.active')" :value="activeCount" :sub="t('notificationType.pctOfData', { n: pct(activeCount) })" action :pressed="filterState === 'on'" @select="quick('on')" />
      <MdKpi icon="info" tone="warning" :label="t('notificationType.kpi.inactive')" :value="rows.length - activeCount" :sub="t('notificationType.kpi.inactiveSub')" action :pressed="filterState === 'off'" @select="quick('off')" />
    </div>

    <p class="nt-note" role="note">
      <MdIcon name="info" :size="16" />
      <span>{{ t('notificationType.fixedNote') }}</span>
    </p>

    <MdDataTable
      ref="table"
      :columns="columns"
      :rows="filteredRows"
      :total-rows="rows.length"
      row-key="code"
      :loading="loading"
      :error="fetchError || ''"
      :entity-label="t('notificationType.entity')"
      empty-icon="layers"
      :empty-text="t('notificationType.empty')"
      initial-sort="sort_order"
      :aria-label="t('notificationType.tableAria')"
      @retry="loadData"
      @clear-filters="clearAll">
      <template #toolbar>
        <label class="md-search">
          <MdIcon name="search" />
          <input v-model.trim="search" type="search" :placeholder="t('notificationType.searchPlaceholder')" :aria-label="t('notificationType.searchAria')" />
        </label>
        <MdDropdown v-model="filterStatus" :label="t('notificationType.col.status')" :options="stateOptions" multiple />
      </template>

      <template #cell-sort_order="{ row }">
        <div class="md-ident">
          <span class="md-avatar nt-dot" :class="`k-${tone(row.code)}`"><span aria-hidden="true">{{ emoji(row.code) }}</span></span>
          <div><b>{{ title(row) }}</b><small class="nt-code">{{ row.code }}</small></div>
        </div>
      </template>
      <template #cell-recipients="{ row }">
        <span>{{ row.recipients }}</span>
      </template>
      <template #cell-description="{ row }">
        <span v-if="row.description">{{ row.description }}</span><span v-else class="md-muted">—</span>
      </template>
      <template #cell-is_active="{ row }">
        <button v-if="canWrite" type="button" class="nt-switch" role="switch" :aria-checked="String(row.is_active)"
          :aria-label="t('notificationType.toggleAria', { name: title(row) })" :disabled="busy === row.code" @click="toggle(row)">
          <span class="nt-switch__track"><span class="nt-switch__thumb" /></span>
          <span>{{ row.is_active ? t('notificationType.active') : t('notificationType.inactive') }}</span>
        </button>
        <MdBadge v-else :tone="row.is_active ? 'success' : 'neutral'">{{ row.is_active ? t('notificationType.active') : t('notificationType.inactive') }}</MdBadge>
      </template>
      <template #cell-updated_at="{ row }">
        <div>{{ fmtDate(row.updated_at) }}</div><small class="md-muted">{{ row.updated_by ? userName(row.updated_by) : t('notificationType.byDefault') }}</small>
      </template>

      <template v-if="canWrite" #actions="{ row }">
        <button type="button" class="md-icon-btn" :aria-label="t('notificationType.editAria', { name: title(row) })" @click="openEdit(row)"><MdIcon name="edit" /></button>
      </template>

      <template #card="{ row }">
        <div class="md-card__top">
          <span class="md-avatar nt-dot" :class="`k-${tone(row.code)}`"><span aria-hidden="true">{{ emoji(row.code) }}</span></span>
          <div style="flex: 1"><b class="md-strong">{{ title(row) }}</b><div class="md-muted nt-code">{{ row.code }}</div></div>
          <MdBadge :tone="row.is_active ? 'success' : 'neutral'">{{ row.is_active ? t('notificationType.active') : t('notificationType.inactive') }}</MdBadge>
        </div>
        <div class="md-card__grid">
          <div>{{ t('notificationType.col.recipients') }}<b>{{ row.recipients }}</b></div>
          <div>{{ t('notificationType.col.description') }}<b>{{ row.description || '—' }}</b></div>
          <div>{{ t('notificationType.col.titleEn') }}<b>{{ row.title_en }}</b></div>
          <div>{{ t('notificationType.col.updatedAt') }}<b>{{ fmtDate(row.updated_at) }}</b></div>
        </div>
      </template>
    </MdDataTable>

    <NotificationTypeForm :visible="!!editing" :item="editing" :submitting="submitting" :error="actionError" @submit="onFormSubmit" @cancel="editing = null" />
  </MdPage>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { currentIntlLocale } from '../../../../i18n'
import NotificationTypeForm from './NotificationTypeForm.vue'
import { listNotificationTypes, updateNotificationType } from '../model'
import { useToast } from '../../../../utils/toast'
import { useUserNames } from '../../../../auth/useUserNames'
import { useCanManageMasterData } from '../../../../auth/useMasterAccess'
import { MdPage, MdKpi, MdDataTable, MdBadge, MdIcon, MdDropdown } from '../../../shared/masterdata-ui'

const { t, locale } = useI18n()
const { userName } = useUserNames()
// Owner/Admin boleh mengubah; peran lain hanya melihat (server tetap memeriksa).
const canWrite = useCanManageMasterData()
const { show: showToast } = useToast()

// Warna dan ikon sama dengan lonceng notifikasi web dan aplikasi mobile.
const TONE = {
  labor_assigned: 'orange', labor_accepted: 'green', report_approved: 'green', labor_reported: 'blue',
  labor_rejected: 'red', report_returned: 'red', extension_requested: 'purple', extension_decided: 'purple'
}
const EMOJI = {
  labor_assigned: '📋', labor_accepted: '✅', labor_rejected: '⛔', labor_reported: '📝',
  report_approved: '🏅', report_returned: '↩️', extension_requested: '📅', extension_decided: '🗓️'
}
const tone = (c) => TONE[c] || 'gray'
const emoji = (c) => EMOJI[c] || '🔔'
const title = (r) => (locale.value === 'en' ? r.title_en : r.title_id) || r.code

const columns = computed(() => [
  { key: 'sort_order', label: t('notificationType.col.name'), sortValue: (r) => r.sort_order },
  { key: 'recipients', label: t('notificationType.col.recipients'), sortValue: (r) => r.recipients || '' },
  { key: 'description', label: t('notificationType.col.description'), sortValue: (r) => r.description || '' },
  { key: 'is_active', label: t('notificationType.col.status'), sortValue: (r) => (r.is_active ? 0 : 1) },
  { key: 'updated_at', label: t('notificationType.col.updatedAt'), sortValue: (r) => r.updated_at || '' }
])

const table = ref(null)
const rows = ref([])
const loading = ref(false)
const fetchError = ref(null)
const actionError = ref('')
const submitting = ref(false)
const busy = ref('')
const search = ref('')
const filterStatus = ref([])
// KPI Aktif/Nonaktif = filter satu status.
const filterState = computed(() => (filterStatus.value.length === 1 ? filterStatus.value[0] : 'all'))
const editing = ref(null)

const stateOptions = computed(() => [
  { value: 'on', label: t('notificationType.active'), count: activeCount.value },
  { value: 'off', label: t('notificationType.inactive'), count: rows.value.length - activeCount.value }
])
const activeCount = computed(() => rows.value.filter((r) => r.is_active).length)
const pct = (n) => (rows.value.length ? Math.round((n / rows.value.length) * 100) : 0)
const fmtDate = (v) => {
  if (!v) return '-'
  const d = new Date(v)
  return isNaN(d) ? String(v) : d.toLocaleString(currentIntlLocale(), { dateStyle: 'medium', timeStyle: 'short' })
}

const filteredRows = computed(() => {
  const q = search.value.toLowerCase()
  return rows.value.filter((r) =>
    (!q || [r.code, r.title_id, r.title_en, r.recipients, r.description].some((v) => String(v || '').toLowerCase().includes(q))) &&
    (!filterStatus.value.length || filterStatus.value.includes(r.is_active ? 'on' : 'off'))
  )
})

function clearAll() {
  search.value = ''
  filterStatus.value = []
}
function quick(k) {
  filterStatus.value = filterState.value === k ? [] : [k]
}

async function loadData() {
  loading.value = true
  fetchError.value = null
  try {
    rows.value = await listNotificationTypes()
  } catch (err) {
    console.error('[NotificationType] Failed to load:', err)
    fetchError.value = err?.message || t('notificationType.loadFailed')
  } finally {
    loading.value = false
  }
}

function replaceRow(saved) {
  if (saved) rows.value = rows.value.map((r) => (r.code === saved.code ? saved : r))
}

async function toggle(row) {
  busy.value = row.code
  try {
    replaceRow(await updateNotificationType(row.code, { is_active: !row.is_active }))
    showToast(row.is_active ? t('notificationType.toastOff', { name: title(row) }) : t('notificationType.toastOn', { name: title(row) }))
  } catch (err) {
    showToast(err?.message || t('notificationType.saveFailed'), 'error')
  } finally {
    busy.value = ''
  }
}

function openEdit(row) {
  editing.value = { ...row }
  actionError.value = ''
}

async function onFormSubmit(formData) {
  submitting.value = true
  actionError.value = ''
  try {
    replaceRow(await updateNotificationType(editing.value.code, formData))
    showToast(t('notificationType.toastUpdated'))
    editing.value = null
  } catch (err) {
    console.error('[NotificationType] Save failed:', err)
    actionError.value = err?.message || t('notificationType.saveFailed')
  } finally {
    submitting.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.nt-note {
  display: flex; gap: 8px; align-items: flex-start; margin: 0; padding: 10px 14px;
  border: 1px solid var(--border); border-radius: 12px; background: var(--surface-muted);
  color: var(--text-muted); font-size: 13px; line-height: 18px;
}
.nt-code { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 11px; }
.nt-dot { --c: #7a766c; background: color-mix(in srgb, var(--c) 16%, transparent); font-size: 16px; }
.k-orange { --c: #e67700; } .k-green { --c: #2e7d4f; } .k-blue { --c: #0f8fb8; }
.k-red { --c: #ba1a1a; } .k-purple { --c: #6b4fa0; }
.nt-switch {
  appearance: none; border: 0; background: none; padding: 2px 0; display: inline-flex; align-items: center; gap: 8px;
  font: inherit; font-size: 13px; color: var(--text); cursor: pointer;
}
.nt-switch:disabled { opacity: 0.6; cursor: progress; }
.nt-switch__track {
  width: 36px; height: 20px; border-radius: 999px; background: var(--border-strong); position: relative;
  transition: background 150ms ease; flex: none;
}
.nt-switch__thumb {
  position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25); transition: transform 150ms ease;
}
.nt-switch[aria-checked='true'] .nt-switch__track { background: var(--success); }
.nt-switch[aria-checked='true'] .nt-switch__thumb { transform: translateX(16px); }
.nt-switch:focus-visible { outline: none; }
.nt-switch:focus-visible .nt-switch__track { box-shadow: 0 0 0 3px color-mix(in srgb, var(--brand) 30%, transparent); }
</style>
