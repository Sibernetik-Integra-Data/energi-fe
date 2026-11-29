<template>
    <section class="ins" :aria-label="title">
        <header class="ins-hero" style="--ins-accent: #C9A94E">
            <div>
                <p class="ins-eyebrow">{{ t('insights.eyebrow') }}</p>
                <h1>{{ title }}</h1>
                <p class="ins-muted">{{ description }}</p>
            </div>
            <span class="ins-today"><MdIcon name="calendar" :size="14" /> {{ fmtLong(today) }}</span>
        </header>

        <div v-if="error" class="ins-note" role="status">{{ t('insights.loadFailed') }}</div>

        <div class="md-kpis">
            <MdKpi icon="eye" tone="info" :label="t('insights.sensus.total')" :value="show(k.sensus)"
                :sub="t('insights.sensus.recentSub', { n: k.recent ?? 0 })" />
            <MdKpi icon="list" tone="brand" :label="t('insights.sensus.details')" :value="show(k.details)"
                :sub="t('insights.sensus.detailsSub')" />
            <MdKpi icon="check" tone="success" :label="t('insights.sensus.planned')" :value="show(planned)"
                :sub="t('insights.sensus.plannedSub', { n: pct })" />
            <MdKpi icon="alert" tone="warning" :label="t('insights.sensus.unplanned')" :value="show(k.unplanned)"
                :sub="t('insights.work.unplannedSub')" :action="k.unplanned > 0"
                :hint="t('insights.work.openPlanning')" @select="router.push('/planning')" />
        </div>

        <div v-if="data" class="ins-charts">
            <div>
                <div class="ins-chart-wrap">
                    <MdBarChart :title="t('insights.sensus.dailyTitle')" :subtitle="t('insights.work.dailySub', { n: data.daily.length })"
                    :legend="legend" :bars="dailyBars" :selected="pickedDay ? [pickedDay] : []"
                    @toggle="pickedDay = pickedDay === $event ? '' : $event" />
                    <p v-if="emptyMsg[0]" class="ins-empty">{{ emptyMsg[0] }}</p>
                </div>
                <p class="ins-detail" role="status">{{ dayDetail }}</p>
            </div>
            <div>
                <div class="ins-chart-wrap">
                    <MdBarChart :title="t('insights.sensus.groupTitle')" :subtitle="t('insights.sensus.groupSub')"
                    :legend="legend" :bars="groupBars" :selected="pickedGroup ? [pickedGroup] : []"
                    @toggle="pickedGroup = pickedGroup === $event ? '' : $event" />
                    <p v-if="emptyMsg[1]" class="ins-empty">{{ emptyMsg[1] }}</p>
                </div>
                <p class="ins-detail" role="status">{{ groupDetail }}</p>
            </div>
        </div>
    </section>
</template>

<script setup>
// Kepala halaman + KPI + grafik untuk menu Sensus.
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { currentIntlLocale } from '../../../i18n'
import { MdBarChart, MdIcon, MdKpi } from '../masterdata-ui'
import { loadInsightsSource, parseKey, sensusInsights } from './insightsData'
import { todayKey } from '../../planning/planData'
import './insights.css'

defineProps({
    title: { type: String, required: true },
    description: { type: String, default: '' }
})

const { t, locale } = useI18n()
const router = useRouter()
const today = todayKey()
const data = ref(null)
const error = ref(false)
const pickedDay = ref('')
const pickedGroup = ref('')

const fmt = (k, o) => (void locale.value, parseKey(k).toLocaleDateString(currentIntlLocale(), o))
const fmtLong = (k) => fmt(k, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const fmtShort = (k) => fmt(k, { day: 'numeric', month: 'short' })
const show = (v) => (v === undefined || v === null ? '—' : v)

const k = computed(() => data.value?.kpi || {})
const planned = computed(() => (data.value ? k.value.details - k.value.unplanned : undefined))
const pct = computed(() => (k.value.details ? Math.round((planned.value / k.value.details) * 100) : 0))
const legend = computed(() => [
    { label: t('insights.sensus.legendPlanned'), color: 'var(--success)' },
    { label: t('insights.sensus.legendUnplanned'), color: 'var(--warning, #d9a400)' }
])
const segments = (r) => [
    { value: r.planned, color: 'var(--success)' },
    { value: r.unplanned, color: 'var(--warning, #d9a400)' }
]
const countText = (r) => t('insights.sensus.count', { n: r.planned + r.unplanned, planned: r.planned, unplanned: r.unplanned })
const groupName = (g) => (g === 'other' ? t('insights.sensus.otherGroup') : t(`nav.${g}`))

const dailyBars = computed(() => (data.value?.daily || []).map((d) => ({
    key: d.key, label: fmtShort(d.key), ariaLabel: `${fmtShort(d.key)}: ${countText(d)}`, segments: segments(d)
})))
const groupBars = computed(() => (data.value?.groups || []).map((g) => ({
    key: g.key, label: groupName(g.key), ariaLabel: `${groupName(g.key)}: ${countText(g)}`, segments: segments(g)
})))

const emptyMsg = computed(() => {
    if (!data.value) return []
    const has = (list) => list.some((r) => r.planned + r.unplanned > 0)
    return [has(data.value.daily) ? '' : t('insights.sensus.emptyDaily'), has(data.value.groups) ? '' : t('insights.sensus.emptyGroups')]
})

const dayDetail = computed(() => {
    const d = data.value?.daily.find((x) => x.key === pickedDay.value)
    if (!d) return t('insights.clickHint')
    return d.planned + d.unplanned ? `${fmtLong(d.key)}: ${countText(d)}` : t('insights.sensus.noneDay', { day: fmtLong(d.key) })
})
const groupDetail = computed(() => {
    const g = data.value?.groups.find((x) => x.key === pickedGroup.value)
    return g ? `${groupName(g.key)}: ${countText(g)}` : t('insights.clickHint')
})

onMounted(async () => {
    try {
        data.value = sensusInsights(await loadInsightsSource(), today)
    } catch {
        error.value = true
    }
})
</script>
