import i18n, { currentIntlLocale } from '../../i18n'

const t = (k, p) => i18n.global.t(k, p)
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

export function clock(iso) {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString(currentIntlLocale(), { hour: '2-digit', minute: '2-digit' })
}

/** Waktu di daftar: jam bila hari ini, "Kemarin", atau tanggal singkat. */
export function listTime(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  if (sameDay(d, now)) return clock(iso)
  const y = new Date(now); y.setDate(now.getDate() - 1)
  if (sameDay(d, y)) return t('chat.yesterday')
  return d.toLocaleDateString(currentIntlLocale(), { day: 'numeric', month: 'short' })
}

/** Label pemisah hari di ruang percakapan. */
export function dayLabel(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  if (sameDay(d, now)) return t('chat.today')
  const y = new Date(now); y.setDate(now.getDate() - 1)
  if (sameDay(d, y)) return t('chat.yesterday')
  return d.toLocaleDateString(currentIntlLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

export const dayKey = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

export function initialsOf(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[1][0]).toUpperCase()
}
