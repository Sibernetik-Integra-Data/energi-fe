<template>
  <!-- Kepala halaman Perencanaan (prototipe p11): judul + ringkasan 7 hari ke depan + rincian
       sensus yang belum direncanakan dengan pintasan "Rencanakan". -->
  <section class="pl-hero" :class="{ 'pl-hero--rich': showSide }">
    <div class="pl-hero__intro">
      <p class="pl-eyebrow">{{ t('planning.hero.eyebrow') }}</p>
      <h1>{{ t('nav.planning') }}</h1>
      <p class="pl-muted">{{ t('planning.intro') }}</p>
      <div class="pl-hero__meta">
        <span><MdIcon name="calendar" :size="14" /> {{ t('planning.hero.today', { date: fmtLong(today) }) }}</span>
        <span v-if="lastSensus"><MdIcon name="eye" :size="14" /> {{ t('planning.hero.lastSensus', { date: fmtDate(lastSensus) }) }}</span>
      </div>
      <div v-if="canWrite" class="pl-hero__acts">
        <button type="button" class="md-btn md-btn--primary" @click="$emit('add', $event.currentTarget)"><MdIcon name="plus" />{{ t('planning.addPlan') }}</button>
      </div>
    </div>

    <div v-if="loading" class="pl-hero__side"><div class="pl-sk" style="min-height: 180px" /></div>
    <div v-else-if="showSide" class="pl-hero__side" :class="{ 'pl-hero__side--one': !(canWrite && todo.length) }">
      <div class="pl-box" aria-labelledby="pl-week-t">
        <div class="pl-box__head">
          <h2 id="pl-week-t">{{ t('planning.hero.nextDays', { n: WEEK }) }}</h2>
          <span class="pl-muted">{{ busiest.count ? t('planning.hero.busiest', { day: fmtDay(busiest.key), n: busiest.count }) : t('planning.hero.quiet') }}</span>
        </div>
        <ol class="pl-week" :aria-label="t('planning.hero.weekAria')">
          <li v-for="(d, i) in week" :key="d.key" :class="{ today: i === 0, peak: d.count && d.count === maxLoad }" :title="t('planning.hero.dayTitle', { day: fmtDate(d.key), n: d.count })">
            <span class="v">{{ d.count }}</span>
            <span class="b" :style="{ height: `${Math.max(6, (d.count / maxLoad) * 100)}%` }" />
            <span class="l">{{ i === 0 ? t('planning.hero.todayShort') : weekday(d.key) }}<small>{{ Number(d.key.slice(8)) }}</small></span>
          </li>
        </ol>
        <ul class="pl-list">
          <li v-for="p in soon" :key="p.id">
            <span class="pl-dot" :style="{ background: groupColor(p.group) }" aria-hidden="true" />
            <span class="t"><b>{{ p.jobType || '—' }}</b> · {{ t('planning.plots', { list: p.blocks.join(', ') || '—' }) }}</span>
            <span class="when">{{ startsIn(p.startDate) }}</span>
          </li>
          <li v-if="!soon.length" class="pl-muted">{{ t('planning.hero.noneSoon') }}</li>
        </ul>
      </div>

      <div v-if="canWrite && todo.length" class="pl-box" aria-labelledby="pl-todo-t">
        <div class="pl-box__head">
          <h2 id="pl-todo-t">{{ t('planning.hero.unplanned') }}</h2>
          <span class="pl-strong">{{ t('planning.hero.unplannedCount', { n: todo.length }) }}</span>
        </div>
        <ul class="pl-list">
          <li v-for="d in todo.slice(0, 3)" :key="d.id">
            <span class="pl-dot" :style="{ background: groupColor(d.group) }" aria-hidden="true" />
            <span class="t"><b>{{ d.job || '—' }}</b><small>{{ t('planning.plots', { list: d.locations.map((l) => l.petak).join(', ') || '—' }) }} · {{ t('planning.hero.sensusOf', { date: fmtShort(d.sensusDate) }) }}</small></span>
            <button type="button" class="md-btn md-btn--sm" :aria-label="t('planning.hero.planAria', { job: d.job, plots: d.locations.map((l) => l.petak).join(', ') })"
              @click="$emit('plan', { sensusId: d.sensusId, detailId: d.id, trigger: $event.currentTarget })">{{ t('planning.hero.plan') }}</button>
          </li>
        </ul>
        <p v-if="todo.length > 3" class="pl-muted pl-more">{{ t('planning.hero.more', { n: todo.length - 3 }) }}</p>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { currentIntlLocale } from '../../../i18n'
import { MdIcon } from '../../shared/masterdata-ui'
import { addDays, dailyLoad, daysIncl, isActive, parseKey } from '../planData'
import { groupColor } from '../planUi'

const WEEK = 7
const props = defineProps({
  plans: { type: Array, default: () => [] }, // rencana dengan .status (planData.planStatus)
  catalog: { type: Array, default: () => [] },
  today: { type: String, required: true },
  canWrite: { type: Boolean, default: false },
  loading: { type: Boolean, default: false }
})
defineEmits(['add', 'plan'])
const { t, locale } = useI18n()

const fmt = (k, opts) => (k ? parseKey(k).toLocaleDateString(currentIntlLocale(), opts) : '—')
const fmtDate = (k) => (void locale.value, fmt(k, { day: 'numeric', month: 'short', year: 'numeric' }))
const fmtShort = (k) => (void locale.value, fmt(k, { day: 'numeric', month: 'short' }))
const fmtLong = (k) => (void locale.value, fmt(k, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))
const fmtDay = (k) => (void locale.value, fmt(k, { weekday: 'short', day: 'numeric', month: 'short' }))
const weekday = (k) => (void locale.value, fmt(k, { weekday: 'short' }))

const active = computed(() => props.plans.filter((p) => isActive(p.status)))
const week = computed(() => dailyLoad(active.value, props.today, WEEK))
const maxLoad = computed(() => Math.max(1, ...week.value.map((d) => d.count)))
const busiest = computed(() => week.value.reduce((a, b) => (b.count > a.count ? b : a), week.value[0] || { count: 0 }))
const soon = computed(() => active.value
  .filter((p) => p.startDate > props.today && p.startDate <= addDays(props.today, WEEK - 1))
  .sort((a, b) => a.startDate.localeCompare(b.startDate)).slice(0, 3))
const startsIn = (k) => { const n = daysIncl(props.today, k) - 1; return n === 1 ? t('planning.hero.startsTomorrow') : t('planning.hero.startsIn', { n }) }
const todo = computed(() => props.catalog.flatMap((s) => s.details.filter((d) => !d.planned).map((d) => ({ ...d, sensusId: s.id, sensusDate: s.date }))))
const lastSensus = computed(() => props.catalog[0]?.date || '')
const showSide = computed(() => !props.loading && (props.plans.length > 0 || todo.value.length > 0))
</script>
