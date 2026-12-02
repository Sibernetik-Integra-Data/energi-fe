<template>
  <!-- variant="card": kepala kartu seperti Sensus/Pembersihan/Panen (insights.css), tanpa pita yang menumpuk. -->
  <div v-if="variant === 'card'" class="md-page md-page--card">
    <header class="ins-hero md-card-hero" :style="{ '--ins-accent': accent || 'var(--brand)' }">
      <div>
        <p class="ins-eyebrow">{{ crumb ?? t('insights.eyebrow') }}</p>
        <h1>{{ title }}</h1>
        <p v-if="description" class="ins-muted">{{ description }}</p>
      </div>
      <div v-if="$slots.actions" class="md-card-hero__side"><slot name="actions" /></div>
    </header>
    <div class="md-body md-body--card">
      <slot />
    </div>
  </div>

  <div v-else class="md-page">
    <section class="md-hero">
      <nav class="md-crumb" :aria-label="t('mdui.breadcrumb')">
        <span>{{ crumb ?? t('mdui.masterData') }}</span><span aria-hidden="true">/</span><b>{{ title }}</b>
      </nav>
      <div class="md-head">
        <div>
          <h1>{{ title }}</h1>
          <p v-if="description">{{ description }}</p>
        </div>
        <div class="md-spacer" />
        <slot name="actions" />
      </div>
    </section>
    <div class="md-body">
      <slot />
    </div>
  </div>
</template>

<script setup>
// Kerangka halaman Data Master gaya "Dasbor KPI": kepala bergradasi + isi yang menumpuk ke atasnya.
// variant="card" dipakai halaman operasional (Upah, Ikhtisar Kinerja) agar seragam dengan Sensus dkk.
import './md.css'
import '../insights/insights.css'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

defineProps({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  // Remah di atas judul; bawaan "Data Master" (halaman lain, mis. Jejak Audit, bisa mengganti).
  // Pada variant="card" menjadi eyebrow; bawaan "Kebun · Ringkasan".
  crumb: { type: String, default: undefined },
  variant: { type: String, default: 'band' },
  accent: { type: String, default: '' }
})
</script>

<style>
.md-page--card { margin: 0; }
.md-body--card { margin-top: 16px; padding: 0; }
.md-card-hero__side { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }
@media (max-width: 720px) { .md-card-hero__side { justify-content: flex-start; } }
</style>
