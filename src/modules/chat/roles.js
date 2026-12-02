// Peran untuk menentukan tombol yang ditawarkan. Server tetap memeriksa setiap permintaan
// (roleGuard: CHAT_ANNOUNCE, CHAT_MODERATE, LABOR_WRITE).
import { getAuthenticatedUser } from '../../auth/keycloak'
import { normalizeAccess } from '../../auth/access'

const role = () => normalizeAccess(getAuthenticatedUser()).toLowerCase()

/** Owner/Admin: hapus pesan siapa pun dan tinjau laporan pesan. */
export const canModerate = () => ['owner', 'admin'].includes(role())
/** Owner/Admin/Kepala/Asisten: membuat pengumuman. */
export const canAnnounce = () => ['owner', 'admin', 'kepala kebun', 'assisten kebun', 'asisten kebun'].includes(role())
/** Mandor: verifikasi laporan pekerja (Setujui/Kembalikan), sama dengan aplikasi mobile. */
export const canReviewReports = () => role() === 'mandor'

/** Peran yang bisa jadi sasaran pengumuman. */
export const AUDIENCE_ROLES = ['kepala kebun', 'assisten kebun', 'mandor', 'pekerja', 'admin', 'owner']
