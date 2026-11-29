import { signedApiFetch } from '../../api/fetch'
import i18n, { currentIntlLocale } from '../../i18n'

const t = (...args) => i18n.global.t(...args)
const te = (key) => i18n.global.te(key)

// Jejak Audit: GET /api/audit-events (filter di server: periode, modul, jenis data,
// hasil, pelaku; urut terbaru, paginasi kursor) dan GET /api/audit-events/:id.

/** Banyak kejadian per muatan (maksimum server 100); "Muat lebih lama" menambah muatan berikutnya. */
export const AUDIT_BATCH = 100
export const PERIODS = [1, 7, 30, 90]
export const OUTCOMES = ['success', 'failure', 'denied', 'partial', 'unknown']

/** Modul dan jenis data yang dicatat backend (data.audit_log, dev 29 Nov 2026). */
export const MODULES = ['masterdata', 'labor', 'sensus', 'planning', 'trips', 'transaction', 'storage']
export const ENTITY_TYPES = [
  'labor_plan', 'transaction_list', 'labor_image', 't_sensus', 't_sensus_detail', 'sensus_photo', 't_plan',
  'trips', 'trip_receipt', 'tph', 'block', 'block_group', 'location', 'driver', 'vehicle', 'group_of_work',
  'type_of_work', 'type_of_need', 'type_of_unit', 'type_of_component', 'type_of_accept', 'progress_status',
  'fullfil_mapping', 'fullfil_params', 'fullfil_payment', 'wage_rule'
]

export async function getAuditEvents({ limit = AUDIT_BATCH, cursor, filters = {} } = {}) {
  const params = new URLSearchParams({ limit: String(limit) })
  if (cursor) params.set('cursor', cursor)
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim()) params.set(key, String(value).trim())
  })
  const response = await signedApiFetch(`/audit-events?${params.toString()}`, { method: 'GET' })
  return {
    rows: Array.isArray(response.data) ? response.data : [],
    meta: response.meta || {}
  }
}

export async function getAuditEvent(id, createdAt) {
  const params = new URLSearchParams({ created_at: createdAt })
  const response = await signedApiFetch(`/audit-events/${encodeURIComponent(id)}?${params.toString()}`, { method: 'GET' })
  return response.data || null
}

/** Rentang waktu untuk filter periode (hari terakhir s.d. sekarang). */
export function periodRange(days, now = new Date()) {
  return { start_at: new Date(now.getTime() - days * 86400000).toISOString(), end_at: now.toISOString() }
}

// ── Label yang mudah dibaca ─────────────────────────────────────────────────

const labelOr = (key, raw) => (te(key) ? t(key) : raw || '—')
export const moduleLabel = (m) => labelOr(`auditLog.module.${m}`, m)
export const entityLabel = (e) => labelOr(`auditLog.entity.${e}`, e)
export const outcomeLabel = (o) => labelOr(`auditLog.outcome.${o}`, o)

/** Kata kerja dari akhiran aksi (mis. wage_rule.update -> "diubah"). */
export function verbOf(action) {
  const verb = String(action || '').split('.').pop()
  return { verb, label: labelOr(`auditLog.verb.${verb}`, verb) }
}

/** Kalimat ringkas: "Aturan Upah #26 diubah". */
export function summaryOf(row) {
  const id = row.entity_id ? ` #${row.entity_id}` : ''
  return `${entityLabel(row.entity_type)}${id} ${verbOf(row.action).label}`.trim()
}

export const OUTCOME_TONE = { success: 'success', failure: 'danger', denied: 'warning', partial: 'warning', unknown: 'neutral' }
export const VERB_ICON = { create: 'plus', update: 'edit', delete: 'trash', file_upload: 'upload', metadata_create: 'upload' }

export function formatAuditDate(value, withSeconds = false) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.DateTimeFormat(currentIntlLocale(), {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    ...(withSeconds ? { second: '2-digit' } : {}), hour12: false, timeZone: 'Asia/Jakarta'
  }).format(date)
}

/** "5 menit lalu", "kemarin", ... */
export function relativeTime(value, now = new Date()) {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const sec = Math.round((d.getTime() - now.getTime()) / 1000)
  const rtf = new Intl.RelativeTimeFormat(currentIntlLocale(), { numeric: 'auto' })
  const abs = Math.abs(sec)
  if (abs < 60) return rtf.format(sec, 'second')
  if (abs < 3600) return rtf.format(Math.round(sec / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(sec / 3600), 'hour')
  return rtf.format(Math.round(sec / 86400), 'day')
}

export function displayValue(value) {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

export const fieldLabel = (key) => labelOr(`auditLog.fieldName.${key}`, key)

/** Bidang berisi ID pengguna Keycloak: ditampilkan sebagai nama. */
export const USER_FIELDS = new Set(['user_id', 'reported_by', 'reviewed_by', 'created_by', 'updated_by', 'actor_id'])
/** Bidang kode status penugasan (labor_plan.is_accept / master type_of_accept). */
const STATUS_FIELDS = new Set(['is_accept'])

/**
 * Nilai bidang untuk dibaca manusia. userName(id) dari useUserNames dipakai untuk
 * bidang pengguna; kode status penugasan diberi labelnya (mis. 5 -> "Disetujui (5)").
 */
export function readableValue(key, value, userName) {
  if (value === null || value === undefined || value === '') return '—'
  if (USER_FIELDS.has(key) && userName) return userName(value)
  if (STATUS_FIELDS.has(key)) {
    const k = `auditLog.taskStatus.${value}`
    return te(k) ? `${t(k)} (${value})` : String(value)
  }
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) return formatAuditDate(value, true)
  return displayValue(value)
}

/** Kunci hari (YYYY-MM-DD, WIB) untuk grafik per hari. */
export function dayKey(value) {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

export function formatDayKey(key) {
  if (!key) return '—'
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(currentIntlLocale(), { day: 'numeric', month: 'short' })
}

/**
 * Baris perubahan untuk tampilan "sebelum → sesudah". Untuk ubah: bidang di
 * changed_fields (atau yang nilainya berbeda); tambah/hapus: semua bidang.
 */
export function diffRows(event) {
  const before = event?.old_value && typeof event.old_value === 'object' ? event.old_value : null
  const after = event?.new_value && typeof event.new_value === 'object' ? event.new_value : null
  const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})])
  let shown = [...keys]
  if (before && after) {
    const changed = Array.isArray(event.changed_fields) ? event.changed_fields.map(String) : null
    shown = changed?.length ? changed : shown.filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]))
  }
  return shown.map((key) => ({
    key,
    label: fieldLabel(key),
    before: before ? before[key] : undefined,
    after: after ? after[key] : undefined,
    hasBefore: Boolean(before),
    hasAfter: Boolean(after),
    // Bidang tercatat berubah tetapi nilainya tidak direkam trigger audit.
    missing: Boolean(before && after) && !(key in before) && !(key in after)
  }))
}
