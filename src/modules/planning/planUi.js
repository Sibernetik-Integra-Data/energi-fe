// Warna kelompok kerja halaman Perencanaan (sama dengan seri Dasbor); nilai dari
// planning.css agar mode gelap ikut.
export const GROUP_VAR = {
  pembersihan: 'var(--pl-c-pembersihan)',
  pemupukan: 'var(--pl-c-pemupukan)',
  panen: 'var(--pl-c-panen)'
}
export const groupColor = (key) => GROUP_VAR[key] || 'var(--text-soft)'
