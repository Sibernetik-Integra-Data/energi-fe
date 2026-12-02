<template>
  <MdPage variant="card" accent="#2e7d4f" :title="t('upah.title')" :description="t('upah.description')">
    <template #actions>
      <router-link v-if="viewAll" class="md-btn" to="/master-data/wage-formula"><MdIcon name="sliders" />{{ t('upah.formulas') }}</router-link>
    </template>

    <p v-if="!viewAll" class="up-own" role="note"><MdIcon name="info" :size="16" /> {{ isMandor ? t('upah.teamOnly') : t('upah.ownOnly') }}</p>

    <section class="up-period md-panel" :aria-label="t('upah.period')">
      <div class="up-presets" role="group" :aria-label="t('upah.period')">
        <button v-for="p in PRESETS" :key="p" type="button" class="md-chip" :aria-pressed="String(preset === p)" :class="{ on: preset === p }" @click="usePreset(p)">
          {{ t(`upah.preset.${p}`) }}
        </button>
      </div>
      <label>{{ t('upah.from') }} <input v-model="from" class="md-input" type="date" :max="to" @change="preset = ''" /></label>
      <label>{{ t('upah.to') }} <input v-model="to" class="md-input" type="date" :min="from" @change="preset = ''" /></label>
      <button type="button" class="md-btn md-btn--primary" :disabled="loading" @click="load"><MdIcon name="refresh" />{{ t('upah.show') }}</button>
    </section>

    <div class="md-kpis">
      <MdKpi icon="star" tone="success" :label="t('upah.kpi.total')" :value="money(data.total)" :sub="t('upah.kpi.totalSub', { from: fmtDay(data.from || from), to: fmtDay(data.to || to) })" />
      <MdKpi icon="users" tone="info" :label="t('upah.kpi.workers')" :value="data.workers.length" :sub="t('upah.kpi.workersSub')" />
      <MdKpi icon="check" tone="brand" :label="t('upah.kpi.tasks')" :value="data.items.length" :sub="t('upah.kpi.avg', { v: money(avg) })" />
      <MdKpi icon="alert" tone="warning" :label="t('upah.kpi.errors')" :value="errorCount" :sub="errorCount ? t('upah.kpi.errorsSub') : t('upah.kpi.noErrors')"
        :action="errorCount > 0" :pressed="onlyErrors" @select="onlyErrors = !onlyErrors" />
    </div>

    <div class="up-charts">
      <div class="up-chart">
        <MdBarChart :title="t('upah.chart.workers')" :subtitle="t('upah.chart.workersSub')" :legend="legend" :bars="workerBars"
          :selected="picked ? [picked] : []" @toggle="picked = picked === $event ? '' : $event" />
        <p v-if="!data.workers.length && !loading" class="up-empty">{{ t('upah.empty') }}</p>
      </div>
      <div class="up-chart">
        <MdBarChart :title="t('upah.chart.daily')" :subtitle="t('upah.chart.dailySub')" :legend="legend" :bars="dayBars" :selected="[]" @toggle="() => {}" />
        <p v-if="!data.items.length && !loading" class="up-empty">{{ t('upah.empty') }}</p>
      </div>
    </div>

    <MdDataTable :columns="columns" :rows="tableRows" :total-rows="data.workers.length" :loading="loading" :error="error"
      :entity-label="t('upah.entity')" empty-icon="users" :empty-text="t('upah.empty')" initial-sort="total" :initial-dir="-1"
      :aria-label="t('upah.title')" @retry="load" @clear-filters="clearFilters">
      <template #toolbar>
        <label class="md-search">
          <MdIcon name="search" />
          <input v-model.trim="search" type="search" :placeholder="t('upah.search')" :aria-label="t('upah.search')" />
        </label>
        <button v-if="picked || onlyErrors || search" type="button" class="md-btn md-btn--ghost md-btn--sm" @click="clearFilters">{{ t('upah.clear') }}</button>
      </template>
      <template #cell-name="{ row }">
        <div class="md-ident"><span class="md-avatar">{{ initial(row.name) }}</span><div><b>{{ row.name }}</b><small>{{ t('upah.tasksN', { n: row.tasks }) }}</small></div></div>
      </template>
      <template #cell-parts="{ row }">
        <span class="md-muted">{{ row.parts.map((p) => `${p.name} ${money(p.value)}`).join(' · ') || '—' }}</span>
      </template>
      <template #cell-total="{ row }">
        <b class="md-num">{{ money(row.total) }}</b>
        <span v-if="row.errors" class="up-warn"> · {{ t('upah.errorsN', { n: row.errors }) }}</span>
      </template>
      <template #actions="{ row }">
        <button type="button" class="md-icon-btn" :aria-label="t('upah.detailAria', { name: row.name })" :title="t('upah.detail')" @click="detail = row"><MdIcon name="eye" /></button>
      </template>
      <template #card="{ row }">
        <div class="md-card__top">
          <span class="md-avatar">{{ initial(row.name) }}</span>
          <div style="flex: 1"><b class="md-strong">{{ row.name }}</b><div class="md-muted" style="font-size: 12px">{{ t('upah.tasksN', { n: row.tasks }) }}</div></div>
          <b>{{ money(row.total) }}</b>
        </div>
      </template>
    </MdDataTable>

    <MdModal :open="!!detail" :title="detail ? t('upah.detailTitle', { name: detail.name }) : ''" :subtitle="t('upah.kpi.totalSub', { from: fmtDay(data.from), to: fmtDay(data.to) })" size="lg" @close="detail = null">
      <div v-if="detail" class="up-detail">
        <section class="up-sum">
          <div class="up-sum-head">
            <span class="up-avatar">{{ initial(detail.name) }}</span>
            <div class="up-sum-who"><b>{{ detail.name }}</b><span class="md-muted">{{ t('upah.detailTasks', { n: detail.tasks }) }}<template v-if="detail.errors"> · {{ t('upah.detailErrors', { n: detail.errors }) }}</template></span></div>
            <div class="up-sum-total"><span class="md-muted">{{ t('upah.detailTotal') }}</span><strong>{{ money(detail.total) }}</strong></div>
          </div>
          <div v-if="detail.total > 0" class="up-bar" role="img" :aria-label="detail.parts.map((p) => `${p.name} ${money(p.value)}`).join(', ')">
            <span v-for="p in detail.parts" :key="p.name" :style="{ width: `${(p.value / detail.total) * 100}%`, background: color(p.name) }" />
          </div>
          <ul class="up-legend">
            <li v-for="p in detail.parts" :key="p.name"><i :style="{ background: color(p.name) }" />{{ p.name }}<b>{{ money(p.value) }}</b><small class="md-muted">{{ pct(p.value, detail.total) }}</small></li>
          </ul>
        </section>
        <article v-for="it in detail.items" :key="it.labor_plan_id" class="up-task" :class="{ bad: it.error }">
          <header>
            <div class="up-task-date"><b>{{ dayNum(it.date) }}</b><span>{{ monShort(it.date) }}</span></div>
            <div class="up-task-title">
              <b>{{ it.job || '—' }}</b>
              <div class="up-chips"><span v-for="v in volChips(it)" :key="v" class="up-chip">{{ v }}</span></div>
            </div>
            <div class="up-task-total"><span class="md-muted">{{ t('upah.taskTotal') }}</span><strong>{{ it.total === null ? '—' : money(it.total) }}</strong></div>
          </header>
          <p v-if="it.error" class="up-warn"><MdIcon name="alert" /> {{ it.error }}</p>
          <div v-if="it.components.some((c) => !c.include_in_total)" class="up-basis">
            <span class="up-basis-label">{{ t('upah.basisLabel') }}</span>
            <span v-for="c in it.components.filter((c) => !c.include_in_total)" :key="c.code" class="up-basis-item">{{ c.name }} <b>{{ num(c.value) }}</b></span>
          </div>
          <ul class="up-lines">
            <li v-for="c in it.components.filter((c) => c.include_in_total)" :key="c.code" :class="{ zero: !c.value }">
              <i :style="{ background: color(c.name) }" /><span>{{ c.name }}</span><b>{{ money(c.value) }}</b>
            </li>
          </ul>
        </article>
      </div>
      <template #footer><button type="button" class="md-btn" @click="detail = null">{{ t('upah.close') }}</button></template>
    </MdModal>
  </MdPage>
</template>

<script setup>
// Rekap upah harian pekerja dari laporan Disetujui, dihitung server memakai Rumus Upah,
// Parameter Pemetaan, dan Aturan Upah yang berlaku pada tanggal kerja.
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { currentIntlLocale } from '../../../i18n'
import { useUserNames } from '../../../auth/useUserNames'
import { canViewAllWages, isMandorAccess } from '../../../auth/access'
import { profileToUser, getAuthenticatedUser } from '../../../auth/keycloak'
import { useAppStore } from '../../../stores'
import { MdPage, MdKpi, MdBarChart, MdDataTable, MdModal, MdIcon } from '../../shared/masterdata-ui'
import { componentTotals, loadWages, presetRange } from '../model'

const { t, locale } = useI18n()
const { userName } = useUserNames()
const appStore = useAppStore()
// Owner & Admin melihat semua pekerja; peran lain hanya upah sendiri (server yang membatasi).
const me = computed(() => profileToUser(appStore.profile) || getAuthenticatedUser())
const viewAll = computed(() => canViewAllWages(me.value))
// Mandor: upah sendiri + pekerja yang laporannya ia setujui.
const isMandor = computed(() => isMandorAccess(me.value))
const PRESETS = ['today', 'week', 'month', 'lastMonth']
const PALETTE = ['var(--success)', '#4674ba', '#d9a400', '#8e5ea2', '#7286A0', '#DD5832']

const preset = ref('month')
const from = ref(presetRange('month').from)
const to = ref(presetRange('month').to)
const data = ref({ items: [], workers: [], total: 0, from: '', to: '' })
const loading = ref(false); const error = ref('')
const search = ref(''); const picked = ref(''); const onlyErrors = ref(false); const detail = ref(null)

const money = (n) => `Rp${Number(n || 0).toLocaleString(currentIntlLocale(), { maximumFractionDigits: 0 })}`
// Komponen bantu (mis. target pohon) bukan rupiah: tampilkan sebagai angka biasa.
const num = (n) => Number(n || 0).toLocaleString(currentIntlLocale(), { maximumFractionDigits: 2 })
const fmtDay = (k) => (void locale.value, k ? new Date(`${k}T00:00:00`).toLocaleDateString(currentIntlLocale(), { day: 'numeric', month: 'short', year: 'numeric' }) : '')
const fmtShort = (k) => (void locale.value, new Date(`${k}T00:00:00`).toLocaleDateString(currentIntlLocale(), { day: 'numeric', month: 'short' }))
const initial = (name) => String(name || '#').trim().charAt(0).toUpperCase() || '#'

const okItems = computed(() => data.value.items.filter((i) => i.total !== null))
const avg = computed(() => (okItems.value.length ? data.value.total / okItems.value.length : 0))
const errorCount = computed(() => data.value.items.filter((i) => i.total === null).length)

const partNames = computed(() => componentTotals(data.value.items).map((p) => p.name))
const color = (name) => PALETTE[partNames.value.indexOf(name) % PALETTE.length]
const legend = computed(() => partNames.value.map((n) => ({ label: n, color: color(n) })))
const segmentsOf = (items) => {
  const totals = componentTotals(items)
  return partNames.value.map((n) => ({ value: totals.find((p) => p.name === n)?.value || 0, color: color(n) }))
}

const rows = computed(() => data.value.workers.map((w) => {
  const items = data.value.items.filter((i) => i.user_id === w.user_id)
  return { id: w.user_id, name: userName(w.user_id), tasks: w.tasks, total: w.total, errors: w.errors, items, parts: componentTotals(items) }
}))
const tableRows = computed(() => {
  const q = search.value.toLowerCase()
  return rows.value.filter((r) => (!q || r.name.toLowerCase().includes(q)) && (!picked.value || r.id === picked.value) && (!onlyErrors.value || r.errors > 0))
})
const columns = computed(() => [
  { key: 'name', label: t('upah.col.worker'), sortValue: (r) => r.name },
  { key: 'parts', label: t('upah.col.parts'), sortable: false },
  { key: 'total', label: t('upah.col.total'), sortValue: (r) => r.total, align: 'right' }
])
const workerBars = computed(() => rows.value.slice(0, 14).map((r) => ({
  key: r.id, label: r.name.split(' ')[0], ariaLabel: `${r.name}: ${money(r.total)}`, segments: segmentsOf(r.items)
})))
const dayBars = computed(() => {
  const out = []
  if (!data.value.from || !data.value.to) return out
  const d = new Date(`${data.value.from}T00:00:00`)
  const end = new Date(`${data.value.to}T00:00:00`)
  while (d <= end && out.length < 62) {
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const items = data.value.items.filter((i) => i.date === k)
    out.push({ key: k, label: fmtShort(k), ariaLabel: `${fmtShort(k)}: ${money(items.reduce((s, i) => s + (i.total || 0), 0))}`, segments: segmentsOf(items) })
    d.setDate(d.getDate() + 1)
  }
  const list = out.length > 31 ? out.slice(-31) : out
  // Label tanggal tiap ~7 batang (plus batang terakhir) agar tidak bertumpuk; aria-label tetap lengkap.
  const step = list.length > 10 ? Math.ceil(list.length / 7) : 1
  return list.map((b, i) => ({ ...b, label: i % step === 0 || i === list.length - 1 ? b.label : '' }))
})

const pct = (v, total) => (total ? `${Math.round((v / total) * 100)}%` : '')
const dayNum = (k) => (k ? String(Number(k.slice(8, 10))) : '—')
const monShort = (k) => (void locale.value, k ? new Date(`${k}T00:00:00`).toLocaleDateString(currentIntlLocale(), { month: 'short', year: 'numeric' }) : '')
const volChips = (it) => { const s = inputText(it); return s ? s.split(' · ') : [] }
function inputText(it) {
  // Volume dengan satuan dari server (600 Pohon · 552 Kg); data lama tanpa volumes memakai kode.
  if (Array.isArray(it.volumes) && it.volumes.length) {
    return it.volumes.filter((v) => Number(v.value) > 0).map((v) => `${num(v.value)} ${v.unit || v.code}`).join(' · ')
  }
  const inputs = it.inputs || {}
  return Object.entries(inputs).filter(([k, v]) => /^[A-Z][A-Z0-9]*$/.test(k) && typeof v === 'number' && !k.includes('_')).map(([k, v]) => `${k} ${v}`).join(' · ')
}
function clearFilters() { search.value = ''; picked.value = ''; onlyErrors.value = false }
function usePreset(p) { preset.value = p; const r = presetRange(p); from.value = r.from; to.value = r.to; load() }

async function load() {
  if (!from.value || !to.value || to.value < from.value) { error.value = t('upah.badPeriod'); return }
  loading.value = true; error.value = ''
  try {
    data.value = await loadWages(from.value, to.value)
  } catch (err) {
    error.value = err?.message || t('upah.loadFailed')
  } finally {
    loading.value = false
  }
}
onMounted(load)
</script>

<style scoped>
.up-period { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; padding: 14px 16px; }
.up-period label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--text-muted); }
.up-presets { display: flex; gap: 6px; flex-wrap: wrap; margin-right: auto; }
.up-presets .md-chip.on { background: var(--brand); color: #fff; border-color: var(--brand); }
.up-charts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.up-chart { position: relative; display: flex; flex-direction: column; }
.up-chart > :first-child { flex: 1; }
.up-empty { position: absolute; left: 20px; right: 20px; top: 52%; margin: 0; text-align: center; font-size: 13px; color: var(--text-muted); pointer-events: none; }
.up-own { display: flex; align-items: center; gap: 8px; margin: 0; padding: 10px 14px; border-radius: 10px; font-size: 13px; color: var(--text-muted); border: 1px dashed var(--border); }
.up-warn { color: var(--danger, #dc2626); font-size: 12.5px; }
.up-detail { display: flex; flex-direction: column; gap: 12px; }
.up-sum { border: 1px solid var(--border); border-radius: 14px; padding: 14px 16px; background: var(--surface-2, rgba(0,0,0,.02)); }
.up-sum-head { display: flex; align-items: center; gap: 12px; }
.up-avatar { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; font-weight: 700; background: var(--brand); color: #fff; flex: none; }
.up-sum-who { display: flex; flex-direction: column; font-size: 13px; margin-right: auto; }
.up-sum-who b { font-size: 15px; }
.up-sum-total { display: flex; flex-direction: column; align-items: flex-end; font-size: 12px; }
.up-sum-total strong { font-size: 22px; letter-spacing: -.01em; }
.up-bar { display: flex; height: 10px; border-radius: 6px; overflow: hidden; margin: 12px 0 10px; background: var(--border); }
.up-bar span { height: 100%; }
.up-legend { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 4px 20px; white-space: nowrap; font-size: 12.5px; }
.up-legend li, .up-lines li { display: flex; align-items: center; gap: 8px; }
.up-legend b { margin-left: auto; font-weight: 600; }
.up-legend small { width: 34px; text-align: right; }
.up-legend i, .up-lines i { width: 8px; height: 8px; border-radius: 50%; flex: none; }
.up-task { border: 1px solid var(--border); border-radius: 14px; padding: 12px 14px; }
.up-task.bad { border-color: var(--danger, #dc2626); }
.up-task header { display: flex; align-items: center; gap: 12px; }
.up-task-date { width: 48px; flex: none; display: flex; flex-direction: column; align-items: center; border-radius: 10px; padding: 4px 0; background: color-mix(in srgb, var(--brand) 12%, transparent); color: var(--brand); line-height: 1.1; }
.up-task-date b { font-size: 18px; }
.up-task-date span { font-size: 10.5px; text-transform: uppercase; }
.up-task-title { display: flex; flex-direction: column; gap: 4px; margin-right: auto; font-size: 14px; }
.up-chips { display: flex; flex-wrap: wrap; gap: 4px; }
.up-chip { font-size: 11.5px; padding: 1px 8px; border-radius: 999px; border: 1px solid var(--border); color: var(--text-muted); }
.up-task-total { display: flex; flex-direction: column; align-items: flex-end; font-size: 11.5px; }
.up-task-total strong { font-size: 17px; }
.up-basis { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; margin-top: 10px; padding: 7px 10px; border-radius: 8px; background: var(--surface-2, rgba(0,0,0,.03)); font-size: 12px; color: var(--text-muted); }
.up-basis-label { font-weight: 600; text-transform: uppercase; font-size: 10.5px; letter-spacing: .04em; }
.up-basis-item b { color: var(--text); font-weight: 600; }
.up-lines { list-style: none; margin: 10px 0 0; padding: 0; font-size: 13px; }
.up-lines li { padding: 4px 0; border-top: 1px dashed var(--border); }
.up-lines li:first-child { border-top: 0; }
.up-lines li b { margin-left: auto; font-weight: 600; }
.up-lines li.zero { color: var(--text-muted); }
@media (max-width: 640px) { .up-task header { flex-wrap: wrap; } }
@media (max-width: 1100px) { .up-charts { grid-template-columns: minmax(0, 1fr); } }
</style>
