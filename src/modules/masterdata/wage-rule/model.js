import { signedApiFetch } from '../../../api/fetch'

// Master Aturan Upah (data.wage_rule, energi-be wage_ruleDao).
const BASE = '/wage_rule'

/** Penanda di catatan untuk aturan yang belum diputuskan pemilik produk. */
export const UNDECIDED_TAG = 'BELUM DIPUTUSKAN'

export async function listWageRules({ page = 1, limit = 500 } = {}) {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) })
  const response = await signedApiFetch(`${BASE}?${query}`, { method: 'GET' })
  return { data: response.data || [], meta: response.meta || {} }
}

export async function listTypeOfWork() {
  const response = await signedApiFetch('/type_of_work', { method: 'GET' })
  return response.data || []
}

export async function listTypeOfUnits() {
  const response = await signedApiFetch('/type_of_unit', { method: 'GET' })
  return response.data || []
}

export async function createWageRule(payload) {
  const response = await signedApiFetch(BASE, { method: 'POST', body: JSON.stringify(payload) })
  return response.data || null
}

export async function updateWageRule(id, payload) {
  const response = await signedApiFetch(`${BASE}/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
  return response.data || null
}

export function deleteWageRule(id) {
  return signedApiFetch(`${BASE}/${id}`, { method: 'DELETE' })
}

/** Status versi: berlaku hari ini, akan datang, atau riwayat (sudah diganti/berakhir). */
export function ruleStatus(row, today = new Date().toISOString().slice(0, 10)) {
  if (row.is_current) return 'current'
  if (row.effective_from && row.effective_from > today) return 'upcoming'
  return 'history'
}

export const isUndecided = (row) => String(row?.notes || '').toUpperCase().includes(UNDECIDED_TAG)
