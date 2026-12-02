// Pembantu tabel data bersama (lihat dataTable.css).

export function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] || '?') + (parts[1]?.[0] || '')).toUpperCase()
}

// Warna chip status: selesai/terverifikasi hijau, diajukan biru, berjalan kuning, lainnya oranye.
export function statusTone(status) {
  const s = String(status || '').toLowerCase()
  if (s === 'done' || s === 'verified') return 'done'
  if (s === 'submitted') return 'submitted'
  if (s === 'wip' || s === 'in_progress') return 'wip'
  return 'open'
}

// Warna jenis pekerjaan menurut kelompoknya (ditebak dari nama: panen / pupuk / lainnya = pembersihan).
export function jobTone(name) {
  const n = String(name || '').toLowerCase()
  if (/panen|tbs|harvest/.test(n)) return 'harvest'
  if (/pupuk|dolomit|fertil/.test(n)) return 'fert'
  return 'clean'
}
