import { signedApiFetch } from '../../api/fetch'

// Upah harian pekerja dari laporan Disetujui (energi-be GET /wages).
export async function loadWages(from, to) {
  const q = new URLSearchParams({ from, to })
  const response = await signedApiFetch(`/wages?${q}`, { method: 'GET' })
  return response.data || { items: [], workers: [], total: 0 }
}

const pad = (n) => String(n).padStart(2, '0')
export const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Periode cepat: today | week (7 hari terakhir) | month (bulan berjalan) | lastMonth. */
export function presetRange(preset, now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (preset === 'today') return { from: keyOf(d), to: keyOf(d) }
  if (preset === 'week') return { from: keyOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 6)), to: keyOf(d) }
  if (preset === 'lastMonth') {
    return { from: keyOf(new Date(d.getFullYear(), d.getMonth() - 1, 1)), to: keyOf(new Date(d.getFullYear(), d.getMonth(), 0)) }
  }
  return { from: keyOf(new Date(d.getFullYear(), d.getMonth(), 1)), to: keyOf(d) }
}

/** Jumlah per komponen (nama) untuk satu pekerja atau semua item. */
export function componentTotals(items) {
  const map = new Map()
  for (const it of items) {
    for (const c of it.components || []) {
      if (!c.include_in_total) continue
      const prev = map.get(c.name) || 0
      map.set(c.name, prev + (Number(c.value) || 0))
    }
  }
  return [...map.entries()].map(([name, value]) => ({ name, value }))
}
