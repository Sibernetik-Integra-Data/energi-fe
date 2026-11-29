<template>
    <div v-if="chart" class="flex flex-col gap-2">
        <MdBarChart :title="t('shipping.chart.title')"
            :subtitle="t('shipping.chart.subtitle', { days: chart.days.length, n: totalTrips })"
            :legend="[{ label: t('shipping.chart.received'), color: 'var(--success)' }, { label: t('shipping.chart.pending'), color: 'var(--warning, #b8a44c)' }]"
            :bars="bars" :selected="selected ? [selected] : []"
            @toggle="selected = selected === $event ? '' : $event" />
        <p v-if="picked" class="m-0 text-sm text-(--text-muted)" role="status">
            {{ t('shipping.chart.dayDetail', {
                day: fmtLong(picked.date), n: picked.trips,
                shipped: fmtKg(picked.received + picked.pending), received: fmtKg(picked.receivedQty)
            }) }}
        </p>
        <p v-else-if="!totalTrips" class="m-0 text-sm text-(--text-muted)">{{ t('shipping.chart.empty') }}</p>
    </div>
</template>

<script setup>
// Grafik volume dikirim per tanggal kirim (Kg), dipisah sudah/belum diterima.
// Klik batang untuk melihat rincian hari itu.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { currentIntlLocale } from '../../../i18n'
import { MdBarChart } from '../../shared/masterdata-ui'

const props = defineProps({
    chart: { type: Object, default: null } // { days: [{ key, date, trips, received, pending, receivedQty }] }
})
const { t, locale } = useI18n()
const selected = ref('')

const fmtShort = (d) => (void locale.value, d.toLocaleDateString(currentIntlLocale(), { day: 'numeric', month: 'short' }))
const fmtLong = (d) => (void locale.value, d.toLocaleDateString(currentIntlLocale(), { weekday: 'long', day: 'numeric', month: 'long' }))
const fmtKg = (v) => `${Number(v || 0).toLocaleString(currentIntlLocale(), { maximumFractionDigits: 3 })} Kg`

const totalTrips = computed(() => (props.chart?.days || []).reduce((s, d) => s + d.trips, 0))
const bars = computed(() => (props.chart?.days || []).map((d) => ({
    key: d.key,
    label: fmtShort(d.date),
    ariaLabel: t('shipping.chart.barAria', { day: fmtShort(d.date), n: d.trips, received: fmtKg(d.received), pending: fmtKg(d.pending) }),
    segments: [
        { value: d.received, color: 'var(--success)' },
        { value: d.pending, color: 'var(--warning, #b8a44c)' }
    ]
})))
const picked = computed(() => (props.chart?.days || []).find((d) => d.key === selected.value) || null)
</script>
