import { signedApiFetch } from '../../../api/fetch'

// Master Rumus Upah (data.wage_formula, energi-be wage_formulaDao) + bantuan editor
// (/wages/variables) dan uji coba hitung (/wages/preview).
const BASE = '/wage_formula'

export async function listWageFormulas() {
  const response = await signedApiFetch(BASE, { method: 'GET' })
  return Array.isArray(response.data) ? response.data : []
}

export async function listTypeOfWork() {
  const response = await signedApiFetch('/type_of_work', { method: 'GET' })
  return response.data || []
}

export async function createWageFormula(payload) {
  const response = await signedApiFetch(BASE, { method: 'POST', body: JSON.stringify(payload) })
  return response.data || null
}

export async function updateWageFormula(id, payload) {
  const response = await signedApiFetch(`${BASE}/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
  return response.data || null
}

export function deleteWageFormula(id) {
  return signedApiFetch(`${BASE}/${id}`, { method: 'DELETE' })
}

/** Variabel rumus satu jenis pekerjaan: [{ name, kind, label, value }]. */
export async function listVariables(towId) {
  const response = await signedApiFetch(`/wages/variables?tow_id=${encodeURIComponent(towId)}`, { method: 'GET' })
  return Array.isArray(response.data) ? response.data : []
}

/** Uji coba hitung. formulas opsional menggantikan rumus tersimpan. */
export async function previewWage({ towId, volumes, formulas }) {
  const response = await signedApiFetch('/wages/preview', {
    method: 'POST',
    body: JSON.stringify({ tow_id: towId, volumes, formulas })
  })
  return response.data || null
}

/** Status versi: berlaku hari ini, akan datang, atau riwayat. */
export function formulaStatus(row, today = new Date().toISOString().slice(0, 10)) {
  if (row.is_current) return 'current'
  if (row.effective_from && row.effective_from > today) return 'upcoming'
  return 'history'
}
