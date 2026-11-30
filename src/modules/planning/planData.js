// Perhitungan murni halaman Perencanaan (prototipe p11, 29 Nov 2026): status rencana,
// progres penugasan, katalog sensus untuk formulir, dan validasi. Tanpa akses API.

/** Rentang rencana yang diizinkan (hari, inklusif). Sama dengan pemilih tanggal Sensus. */
export const MIN_DAYS = 7
export const MAX_DAYS = 31
export const NOTES_MAX = 500

/** Status penugasan labor_plan.is_accept (master type_of_accept). */
const TASK = { REJECTED: 2, DONE: 3, CANCELLED: 4, APPROVED: 5 }

export const GROUP_KEYS = ['pembersihan', 'pemupukan', 'panen']

const pad = (n) => String(n).padStart(2, '0')
export const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parseKey = (k) => { const [y, m, d] = String(k).split('-').map(Number); return new Date(y, m - 1, d) }
export const todayKey = (now = new Date()) => keyOf(now)
export const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return keyOf(d) }
/** Jumlah hari inklusif a..b (a = b -> 1). */
export const daysIncl = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 86400000) + 1

/** Progres penugasan: disetujui / dihitung (tanpa Ditolak & Dibatalkan), menunggu verifikasi. */
export function laborProgress(labors) {
  const list = (Array.isArray(labors) ? labors : []).map((l) => Number(l?.is_accept))
  const counted = list.filter((s) => s !== TASK.REJECTED && s !== TASK.CANCELLED)
  return {
    total: counted.length,
    approved: counted.filter((s) => s === TASK.APPROVED).length,
    waiting: counted.filter((s) => s === TASK.DONE).length
  }
}

/**
 * Status tampilan rencana: cancelled (dibatalkan, alasan wajib), done (selesai/tanggal selesai
 * aktual), late (lewat tanggal akhir), in_progress (sudah mulai), planned.
 */
export function planStatus(plan, today = todayKey()) {
  const s = String(plan.status || '').toLowerCase()
  if (s === 'cancelled') return 'cancelled'
  if (s === 'done' || plan.actualEndDate) return 'done'
  if (plan.endDate && plan.endDate < today) return 'late'
  if (s === 'in_progress' || plan.actualStartDate || (plan.startDate && plan.startDate <= today)) return 'in_progress'
  return 'planned'
}
export const STATUS_TONE = { planned: 'info', in_progress: 'warning', late: 'danger', done: 'success', cancelled: 'neutral' }
export const isActive = (status) => status !== 'done' && status !== 'cancelled'
export const CANCEL_REASON_MAX = 1000

/** Jumlah rencana yang berjalan per hari untuk `n` hari mulai `from`. */
export function dailyLoad(plans, from, n) {
  return Array.from({ length: n }, (_, i) => {
    const k = addDays(from, i)
    return { key: k, count: plans.filter((p) => p.startDate && p.endDate && p.startDate <= k && p.endDate >= k).length }
  })
}

/**
 * Katalog sensus untuk formulir: tiap sensus + rinciannya (aktivitas, petak, TPH, sudah
 * direncanakan atau belum). `open` = jumlah rincian yang belum direncanakan.
 */
export function buildCatalog(sensusRows, groupKeyOf, buildLocations) {
  return (Array.isArray(sensusRows) ? sensusRows : []).map((s) => {
    const details = (Array.isArray(s.details) ? s.details : []).map((d) => ({
      id: d.id,
      job: d.type_of_work?.name || '',
      group: groupKeyOf(d.type_of_work),
      description: d.description || '',
      locations: buildLocations(d.blocks, d.tph),
      planned: Boolean(d.planning),
      planId: d.planning?.id ?? null
    }))
    return {
      id: s.id_sensus,
      date: s.sensus_date || '',
      createdBy: s.created_by || '',
      description: s.description || '',
      details,
      open: details.filter((d) => !d.planned).length
    }
  }).sort((a, b) => String(b.date).localeCompare(String(a.date)))
}

/** Teks pencarian kartu sensus: tanggal, pensensus, ID, aktivitas, keterangan, petak. */
export function catalogText(s, extra = []) {
  return [s.id, s.date, s.description, ...extra,
    ...s.details.flatMap((d) => [d.job, d.description, ...d.locations.map((l) => l.petak)])].join(' ').toLowerCase()
}

/**
 * Validasi formulir. form: { sensusId, detailId, startDate, endDate, notes }.
 * Hasil: { ok, errors: { field: kode }, days } — kode diterjemahkan pemanggil.
 */
export function validatePlanForm(form, { editing = false, sensusDate = '', detailPlanned = false } = {}) {
  const errors = {}
  if (!editing) {
    if (!form.sensusId) errors.sensusId = 'sensusRequired'
    if (!form.detailId) errors.detailId = form.sensusId ? 'detailRequired' : 'sensusFirst'
    else if (detailPlanned) errors.detailId = 'detailPlanned'
  }
  if (!form.startDate) errors.startDate = 'startRequired'
  if (!form.endDate) errors.endDate = 'endRequired'
  let days = null
  if (form.startDate && form.endDate) {
    days = daysIncl(form.startDate, form.endDate)
    if (days < 1) errors.endDate = 'endBeforeStart'
    else if (days < MIN_DAYS) errors.endDate = 'tooShort'
    else if (days > MAX_DAYS) errors.endDate = 'tooLong'
    if (!editing && sensusDate && form.startDate < sensusDate) errors.startDate = 'beforeSensus'
  }
  if (String(form.notes || '').length > NOTES_MAX) errors.notes = 'notesTooLong'
  return { ok: !Object.keys(errors).length, errors, days }
}
