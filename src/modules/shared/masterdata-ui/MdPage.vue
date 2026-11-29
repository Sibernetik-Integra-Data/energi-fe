<template>
  <div class="md-page">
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
import './md.css'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

defineProps({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  // Remah di atas judul; bawaan "Data Master" (halaman lain, mis. Jejak Audit, bisa mengganti).
  crumb: { type: String, default: undefined }
})
</script>
