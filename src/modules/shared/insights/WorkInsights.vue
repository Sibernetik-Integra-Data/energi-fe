<template>
    <section class="ins" :aria-label="title">
        <header class="ins-hero" :style="{ '--ins-accent': accent }">
            <div>
                <p class="ins-eyebrow">{{ t('insights.eyebrow') }}</p>
                <h1>{{ title }}</h1>
                <p class="ins-muted">{{ description }}</p>
            </div>
            <span class="ins-today"><MdIcon name="calendar" :size="14" /> {{ fmtLong(today) }}</span>
        </header>

        <div v-if="error" class="ins-note" role="status">{{ t('insights.loadFailed') }}</div>

        <div class="md-kpis">
            <MdKpi icon="layers" tone="info" :label="t('insights.work.active')" :value="show(k.active)"
                :sub="k.late ? t('insights.work.lateSub', { n: k.late }) : t('insights.work.noLate')" />
            <MdKpi icon="inbox" tone="brand" :label="t('insights.work.unplanned')" :value="show(k.unplanned)"
                :sub="t('insights.work.unplannedSub')" :action="canPlan && k.unplanned > 0"
                :hint="t('insights.work.openPlanning')" @select="router.push('/planning')" />
            <MdKpi icon="clock" tone="warning" :label="t('insights.work.waiting')" :value="show(k.waiting)"
                :sub="t('insights.work.waitingSub')" />
            <MdKpi icon="check" tone="success" :label="t('insights.work.approved')" :value="show(k.approved)"
                :sub="t('insights.work.workersSub', { n: k.workers ?? 0 })" />
        </div>

        <div v-if="data" class="ins-charts">
            <div>
                <div class="ins-chart-wrap">
                    <MdBarChart :title="t('insights.work.dailyTitle')" :subtitle="t('insights.work.dailySub', { n: data.daily.length })"
                    :legend="taskLegend" :bars="dailyBars" :selected="pickedDay ? [pickedDay] : []"
                    @toggle="pickedDay = pickedDay === $event ? '' : $event" />
                    <p v-if="emptyMsg[0]" class="ins-empty">{{ emptyMsg[0] }}</p>
                </div>
                <p class="ins-detail" role="status">{{ dayDetail }}</p>
            </div>
            <div>
                <div class="ins-chart-wrap">
                    <MdBarChart :title="t('insights.work.progressTitle')"
                    :subtitle="data.progress.length ? t('insights.work.progressSub', { n: data.progress.length }) : t('insights.work.noActive')"
                    :legend="taskLegend" :bars="progressBars" :selected="pickedPlan ? [pickedPlan] : []"
                    @toggle="pickedPlan = pickedPlan === $event ? '' : $event" />
                    <p v-if="emptyMsg[1]" class="ins-empty">{{ emptyMsg[1] }}</p>
                </div>
                <p class="ins-detail" role="status">{{ planDetail }}</p>
            </div>
        </div>
    </section>
</template>

<script setup>
// Kepala halaman + KPI + grafik untuk modul pekerjaan (Pembersihan, Pemupukan, Panen).
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { currentIntlLocale } from '../../../i18n'
import { MdBarChart, MdIcon, MdKpi } from '../masterdata-ui'
import { loadInsightsSource, parseKey, workInsights } from './insightsData'
import { todayKey } from '../../planning/planData'
import './insights.css'

const props = defineProps({
    group: { type: String, required: true }, // pembersihan | pemupukan | panen
    title: { type: String, required: true },
    description: { type: String, default: '' },
    canPlan: { type: Boolean, default: false }
})

const ACCENT = { pembersihan: '#7286A0', pemupukan: '#51867B', panen: '#DD5832' }
const { t, locale } = useI18n()
const router = useRouter()
const today = todayKey()
const accent = computed(() => ACCENT[props.group] || 'var(--brand)')
const data = ref(null)
const error = ref(false)
const pickedDay = ref('')
const pickedPlan = ref('')

const fmt = (k, o) => (void locale.value, parseKey(k).toLocaleDateString(currentIntlLocale(), o))
const fmtLong = (k) => fmt(k, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const fmtShort = (k) => fmt(k, { day: 'numeric', month: 'short' })
const show = (v) => (v === undefined || v === null ? '—' : v)

const k = computed(() => data.value?.kpi || {})
const taskLegend = computed(() => [
    { label: t('insights.task.approved'), color: 'var(--success)' },
    { label: t('insights.task.waiting'), color: 'var(--warning, #d9a400)' },
    { label: t('insights.task.open'), color: 'var(--border-strong)' }
])
const segments = (r) => [
    { value: r.approved, color: 'var(--success)' },
    { value: r.waiting, color: 'var(--warning, #d9a400)' },
    { value: r.open, color: 'var(--border-strong)' }
]
const sumOf = (r) => r.approved + r.waiting + r.open
const countText = (r) => t('insights.task.count', { approved: r.approved, waiting: r.waiting, open: r.open })

const dailyBars = computed(() => (data.value?.daily || []).map((d) => ({
    key: d.key,
    label: fmtShort(d.key),
    ariaLabel: `${fmtShort(d.key)}: ${countText(d)}`,
    segments: segments(d)
})))
const planLabel = (p) => [p.job || '—', p.blocks.slice(0, 2).join(', ')].filter(Boolean).join(' · ')
const progressBars = computed(() => (data.value?.progress || []).map((p) => ({
    key: String(p.id),
    label: p.blocks[0] || p.job || `#${p.id}`,
    ariaLabel: `${planLabel(p)}: ${countText(p)}`,
    segments: segments(p)
})))

const emptyMsg = computed(() => {
    if (!data.value) return []
    const daily = data.value.daily.some((d) => sumOf(d) > 0) ? '' : t('insights.work.emptyDaily')
    const plans = data.value.progress
    const progress = !plans.length ? t('insights.work.noActive') : plans.some((p) => sumOf(p) > 0) ? '' : t('insights.work.emptyProgress')
    return [daily, progress]
})

const dayDetail = computed(() => {
    const d = data.value?.daily.find((x) => x.key === pickedDay.value)
    if (!d) return t('insights.clickHint')
    return sumOf(d) ? `${fmtLong(d.key)}: ${countText(d)}` : t('insights.work.noTasksDay', { day: fmtLong(d.key) })
})
const planDetail = computed(() => {
    const p = data.value?.progress.find((x) => String(x.id) === pickedPlan.value)
    if (!p) return t('insights.clickHint')
    return `${planLabel(p)} · ${t(`insights.view.${p.view}`)} · ${t('insights.work.until', { date: fmtShort(p.endDate) })} — ${sumOf(p) ? countText(p) : t('insights.work.noTasks')}`
})

onMounted(async () => {
    try {
        data.value = workInsights(await loadInsightsSource(), props.group, today)
    } catch {
        error.value = true
    }
})
</script>
