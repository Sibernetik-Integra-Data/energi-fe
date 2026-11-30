import { ref } from 'vue'

// Laci menu di layar kecil (≤ 920 px): dibuka tombol ☰ di header, ditutup saat
// memilih menu, menekan latar, Esc, atau pindah halaman. Satu status untuk semua halaman.
export const MOBILE_NAV_QUERY = '(max-width: 920px)'
export const mobileNavOpen = ref(false)

export function openMobileNav() { mobileNavOpen.value = true }
export function closeMobileNav() { mobileNavOpen.value = false }
export function toggleMobileNav() { mobileNavOpen.value = !mobileNavOpen.value }
