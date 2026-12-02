<template>
    <!-- Kepala halaman: gaya sama dengan Sensus/Pembersihan/Pemupukan/Panen (insights.css). -->
    <header class="ins-hero shrink-0" style="--ins-accent: #4674ba">
        <div>
            <p class="ins-eyebrow">{{ t('insights.eyebrow') }}</p>
            <h1>{{ intro.title }}</h1>
            <p class="ins-muted">{{ intro.description }}</p>
        </div>
        <div class="sp-hero-side">
            <span class="ins-today"><MdIcon name="calendar" :size="14" /> {{ todayLabel }}</span>
            <label class="sp-filter">
                <span>{{ t('shipping.list.status') }}</span>
                <select :value="status" @change="$emit('update:status', $event.target.value)">
                    <option v-for="option in statusFilters" :key="option.value" :value="option.value">
                        {{ option.label }}
                    </option>
                </select>
            </label>
        </div>
    </header>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <PengirimanPenerimanCard :label="t('shipping.overview.totalTrips')" :value="summary.totalTrips" :unit="t('shipping.overview.tripUnit')"
            icon-bg-class="bg-[#4674ba]">
            <template #icon>
                <BaseIcon name="package" :size="20" class="text-white" />
            </template>
        </PengirimanPenerimanCard>
        <PengirimanPenerimanCard :label="t('shipping.overview.totalShipped')" :value="summary.shippedLabel"
            icon-bg-class="bg-[#b8a44c]">
            <template #icon>
                <BaseIcon name="location" :size="20" class="text-white" />
            </template>
        </PengirimanPenerimanCard>
        <PengirimanPenerimanCard :label="t('shipping.overview.totalReceived')" :value="summary.receivedLabel"
            icon-bg-class="bg-[#00842a]">
            <template #icon>
                <span class="text-white text-lg leading-none" aria-hidden="true">✓</span>
            </template>
        </PengirimanPenerimanCard>
    </div>

    <PengirimanChart :chart="chart" />

    <PengirimanPenerimaanList :items="items" :loading="loading" :total-items="totalItems"
        :current-page="currentPage" :page-size="pageSize" :total-pages="totalPages"
        :visible-pages="visiblePages" @view="$emit('view', $event)"
        @update:current-page="$emit('update:currentPage', $event)"
        @update:page-size="$emit('update:pageSize', $event)" />
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { currentIntlLocale } from '../../../i18n'
import BaseIcon from '../../shared/icon'
import { MdIcon } from '../../shared/masterdata-ui'
import '../../shared/insights/insights.css'
import PengirimanPenerimanCard from './PengirimanPenerimanCard.vue'
import PengirimanChart from './PengirimanChart.vue'
import PengirimanPenerimaanList from './PengirimanPenerimaanList.vue'

const { t } = useI18n()

defineProps({
    intro: { type: Object, required: true },
    summary: { type: Object, required: true },
    items: { type: Array, default: () => [] },
    loading: { type: Boolean, default: false },
    totalItems: { type: Number, default: 0 },
    currentPage: { type: Number, default: 1 },
    pageSize: { type: Number, default: 10 },
    totalPages: { type: Number, default: 1 },
    visiblePages: { type: Array, default: () => [] },
    statusFilters: { type: Array, default: () => [] },
    status: { type: String, default: '' },
    chart: { type: Object, default: null }
})

defineEmits(['view', 'update:status', 'update:currentPage', 'update:pageSize'])

const { locale } = useI18n()
const todayLabel = computed(() => {
    void locale.value // format ulang saat bahasa berganti
    return new Intl.DateTimeFormat(currentIntlLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())
})
</script>

<style scoped>
.sp-hero-side { display: flex; flex-direction: column; align-items: flex-end; gap: 10px; }
.sp-filter { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; color: var(--text-muted); }
.sp-filter select {
    border: 1px solid var(--border); background: var(--surface); color: var(--text); border-radius: 10px;
    padding: 7px 30px 7px 12px; font-size: 13px; cursor: pointer; outline: none;
}
.sp-filter select:focus-visible { border-color: var(--brand); box-shadow: 0 0 0 3px color-mix(in srgb, var(--brand) 25%, transparent); }
@media (max-width: 720px) { .sp-hero-side { align-items: flex-start; } }
</style>
