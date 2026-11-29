// Data ringkasan (KPI + grafik) untuk halaman Sensus dan modul pekerjaan
// (Pembersihan, Pemupukan, Panen). Fungsi murni; pemuatan ada di loadInsights().
import { signedApiFetch } from '../../../api/fetch'
import { groupKeyOf } from '../../dashboard/model'
import { addDays, keyOf, parseKey, planStatus, todayKey } from '../../planning/planData'

const TASK = { NEW: 0, ACCEPTED: 1, REJECTED: 2, DONE: 3, CANCELLED: 4, APPROVED: 5 }

const dateKey = (raw) => {
  if (!raw) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(raw))) return String(raw)
  const d = new Date(raw)
  return Number.isNaN(d.getTime()) ? '' : keyOf(d)
}

/** Rincian sensus datar: { sensusId, date, group, job, planned }. */
export function flattenDetails(sensusRows) {
  return (Array.isArray(sensusRows) ? sensusRows : []).flatMap((s) =>
    (Array.isArray(s.details) ? s.details : []).map((d) => ({
      sensusId: s.id_sensus,
      date: dateKey(s.sensus_date),
      group: groupKeyOf(d.type_of_work) || 'other',
      job: d.type_of_work?.name || '',
      planned: Boolean(d.planning)
    })))
}

/** Rencana ringkas: { id, group, job, blocks, startDate, endDate, status, tasks: [is_accept, point_date] }. */
export function mapPlans(planningRows, today = todayKey()) {
  return (Array.isArray(planningRows) ? planningRows : []).map((p) => {
    const plan = {
      id: p.id,
      group: groupKeyOf(p.sensus_detail?.type_of_work) || 'other',
      job: p.sensus_detail?.type_of_work?.name || '',
      blocks: [...new Set((p.sensus_detail?.blocks || p.blocks || []).map((b) => b?.name).filter(Boolean))],
      startDate: dateKey(p.start_date),
      endDate: dateKey(p.end_date),
      actualEndDate: dateKey(p.actual_end_date),
      status: p.status || '',
      tasks: (Array.isArray(p.labors) ? p.labors : []).map((l) => ({ s: Number(l.is_accept), date: dateKey(l.point_date) }))
    }
    plan.view = planStatus(plan, today)
    return plan
  })
}

/** Tugas pekerja dihitung (tanpa Ditolak/Dibatalkan). */
const counted = (tasks) => tasks.filter((t) => t.s !== TASK.REJECTED && t.s !== TASK.CANCELLED)

/** KPI + grafik satu modul pekerjaan (group = 'pembersihan' | 'pemupukan' | 'panen'). */
export function workInsights({ plans, details }, group, today = todayKey(), days = 14) {
  const mine = plans.filter((p) => p.group === group)
  const active = mine.filter((p) => p.view !== 'done')
  const tasks = mine.flatMap((p) => p.tasks)
  const unplanned = details.filter((d) => d.group === group && !d.planned).length
  const workers = active.flatMap((p) => counted(p.tasks)).length

  // Tugas pekerja per hari kerja (14 hari terakhir s.d. hari ini), per status.
  const from = addDays(today, -(days - 1))
  const daily = Array.from({ length: days }, (_, i) => {
    const key = addDays(from, i)
    const list = counted(tasks.filter((t) => t.date === key))
    return {
      key,
      approved: list.filter((t) => t.s === TASK.APPROVED).length,
      waiting: list.filter((t) => t.s === TASK.DONE).length,
      open: list.filter((t) => t.s === TASK.NEW || t.s === TASK.ACCEPTED).length
    }
  })

  // Progres per rencana aktif (maks 12, yang paling dekat selesai dulu).
  const progress = active
    .slice()
    .sort((a, b) => String(a.endDate).localeCompare(String(b.endDate)))
    .slice(0, 12)
    .map((p) => {
      const list = counted(p.tasks)
      return {
        id: p.id,
        job: p.job,
        blocks: p.blocks,
        view: p.view,
        endDate: p.endDate,
        approved: list.filter((t) => t.s === TASK.APPROVED).length,
        waiting: list.filter((t) => t.s === TASK.DONE).length,
        open: list.filter((t) => t.s === TASK.NEW || t.s === TASK.ACCEPTED).length
      }
    })

  return {
    kpi: {
      active: active.length,
      late: active.filter((p) => p.view === 'late').length,
      unplanned,
      workers,
      waiting: tasks.filter((t) => t.s === TASK.DONE).length,
      approved: tasks.filter((t) => t.s === TASK.APPROVED).length
    },
    daily,
    progress
  }
}

/** KPI + grafik halaman Sensus. */
export function sensusInsights({ sensus, details }, today = todayKey(), days = 14) {
  const from = addDays(today, -(days - 1))
  const last30 = addDays(today, -29)
  const daily = Array.from({ length: days }, (_, i) => {
    const key = addDays(from, i)
    const list = details.filter((d) => d.date === key)
    return { key, planned: list.filter((d) => d.planned).length, unplanned: list.filter((d) => !d.planned).length }
  })
  const groups = ['pembersihan', 'pemupukan', 'panen', 'other'].map((g) => {
    const list = details.filter((d) => d.group === g)
    return { key: g, planned: list.filter((d) => d.planned).length, unplanned: list.filter((d) => !d.planned).length }
  }).filter((g) => g.key !== 'other' || g.planned + g.unplanned > 0)
  return {
    kpi: {
      sensus: sensus.length,
      recent: sensus.filter((s) => dateKey(s.sensus_date) >= last30).length,
      details: details.length,
      unplanned: details.filter((d) => !d.planned).length
    },
    daily,
    groups
  }
}

/** Muat sensus (dengan rincian & planning) dan rencana (dengan tugas pekerja). */
export async function loadInsightsSource() {
  const [s, p] = await Promise.all([
    signedApiFetch('/sensus?page=1&limit=500', { method: 'GET' }),
    signedApiFetch('/planning?page=1&limit=500', { method: 'GET' })
  ])
  const sensus = Array.isArray(s?.data) ? s.data : []
  return { sensus, details: flattenDetails(sensus), plans: mapPlans(Array.isArray(p?.data) ? p.data : []) }
}

export { parseKey }
