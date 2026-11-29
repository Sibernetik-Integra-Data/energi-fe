<template>
  <!-- Gantt swimlane per kelompok kerja (prototipe p09/p11): beban harian, garis hari ini,
       zoom Minggu/Bulan; klik bilah = ubah rencana. -->
  <section class="pl-gantt-wrap" :aria-label="t('planning.gantt.title')">
    <div class="pl-gantt-bar">
      <p class="pl-legend">
        <span><i class="pl-today-key" aria-hidden="true" /> {{ t('planning.gantt.todayLegend', { date: fmtDate(today) }) }}</span>
        <span>{{ t('planning.gantt.progressLegend') }}</span>
        <span v-if="canWrite">{{ t('planning.gantt.clickLegend') }}</span>
      </p>
      <div class="pl-seg" role="group" :aria-label="t('planning.gantt.zoom')">
        <button v-for="z in ['week', 'month']" :key="z" type="button" :aria-pressed="zoom === z" @click="zoom = z">{{ t(`planning.gantt.${z}`) }}</button>
      </div>
    </div>

    <div ref="scroller" class="pl-gx" :style="{ '--lab': '260px', '--dw': `${dw}px`, '--tw': `${range.n * dw}px` }" tabindex="0"
      :aria-label="t('planning.gantt.scrollAria')">
      <div class="pl-gx__in">
        <div class="pl-gx__row pl-gx__load">
          <div class="pl-gx__lab"><b class="pl-small">{{ t('planning.gantt.load') }}</b><div class="pl-muted pl-small">{{ t('planning.gantt.peak', { n: maxLoad }) }}</div></div>
          <div class="pl-gx__tl" role="img" :aria-label="t('planning.gantt.loadAria', { n: maxLoad })">
            <i v-for="d in load" :key="d.key" class="pl-gx__load-bar" :class="{ hi: d.count === maxLoad && d.count > 1 }"
              :style="{ '--h': `${(d.count / maxLoad) * 30}px` }" :title="t('planning.hero.dayTitle', { day: fmtDate(d.key), n: d.count })" />
            <i class="pl-gx__today" :style="{ left: `${todayX}px` }" aria-hidden="true" />
          </div>
        </div>
        <div class="pl-gx__row pl-gx__hdr" aria-hidden="true">
          <div class="pl-gx__lab pl-small pl-muted">{{ t('planning.gantt.plans') }}</div>
          <div class="pl-gx__tl">
            <span v-for="c in header" :key="c.key" :class="{ mo: c.first, td: c.key === today }" v-html="c.html" />
            <i class="pl-gx__today" :style="{ left: `${todayX}px` }" />
          </div>
        </div>
        <div v-for="lane in lanes" :key="lane.key" role="rowgroup" :aria-label="t('planning.gantt.laneAria', { group: lane.label })">
          <div class="pl-gx__row pl-gx__lane">
            <div class="pl-gx__lab"><span class="pl-dot" :style="{ background: groupColor(lane.key) }" />{{ lane.label }}<span class="cnt">{{ t('planning.gantt.count', { n: lane.plans.length }) }}</span></div>
            <div class="pl-gx__tl"><i class="pl-gx__today" :style="{ left: `${todayX}px` }" aria-hidden="true" /></div>
          </div>
          <div v-for="p in lane.plans" :key="p.id" class="pl-gx__row pl-gx__p" :style="{ '--g': groupColor(p.group) }">
            <div class="pl-gx__lab">
              <b :title="p.jobType">{{ p.jobType || '—' }}</b>
              <span class="m">{{ t('planning.plots', { list: p.blocks.join(', ') || '—' }) }}</span>
              <span class="m">{{ fmtShort(p.startDate) }}–{{ fmtShort(p.endDate) }} · {{ t('planning.days', { n: p.days }) }}</span>
              <span class="m pl-flex"><MdBadge :tone="STATUS_TONE[p.status]">{{ t(`planning.status.${p.status}`) }}</MdBadge>{{ progressText(p) }}</span>
              <span v-if="canWrite" class="acts">
                <button type="button" class="md-icon-btn" :aria-label="t('planning.editAria', { job: p.jobType, plots: p.blocks.join(', ') })" @click="$emit('edit', p, $event.currentTarget)"><MdIcon name="edit" /></button>
                <button type="button" class="md-icon-btn md-icon-btn--danger" :aria-label="t('planning.deleteAria', { job: p.jobType, plots: p.blocks.join(', ') })" @click="$emit('remove', p, $event.currentTarget)"><MdIcon name="trash" /></button>
              </span>
            </div>
            <div class="pl-gx__tl">
              <component :is="canWrite ? 'button' : 'div'" :type="canWrite ? 'button' : undefined" class="pl-gx__bar"
                :style="{ left: `${x(p.startDate) * dw}px`, width: `${p.days * dw}px` }" :title="fmtRange(p)"
                :aria-label="canWrite ? t('planning.gantt.barAria', { job: p.jobType, plots: p.blocks.join(', '), range: fmtRange(p) }) : undefined"
                @click="canWrite && $emit('edit', p, $event.currentTarget)">
                <span class="pl-gx__bar-t">{{ p.jobType }} · {{ t('planning.days', { n: p.days }) }}</span>
                <span class="pl-gx__bar-p" :style="{ width: `${p.progress.total ? (p.progress.approved / p.progress.total) * 100 : 0}%` }" />
              </component>
              <i class="pl-gx__today" :style="{ left: `${todayX}px` }" aria-hidden="true" />
            </div>
          </div>
          <div v-if="!lane.plans.length" class="pl-gx__row"><div class="pl-gx__lab pl-small pl-muted">{{ t('planning.gantt.noPlans') }}</div><div class="pl-gx__tl" style="height: 34px" /></div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { currentIntlLocale } from '../../../i18n'
import { MdBadge, MdIcon } from '../../shared/masterdata-ui'
import { GROUP_KEYS, STATUS_TONE, addDays, dailyLoad, daysIncl, parseKey } from '../planData'
import { groupColor } from '../planUi'

const props = defineProps({
  plans: { type: Array, default: () => [] }, // sudah tersaring; punya .status dan .days
  today: { type: String, required: true },
  canWrite: { type: Boolean, default: false }
})
defineEmits(['edit', 'remove'])
const { t, locale } = useI18n()

const zoom = ref('week')
const dw = computed(() => (zoom.value === 'week' ? 34 : 14))
const scroller = ref(null)

const fmt = (k, o) => (k ? parseKey(k).toLocaleDateString(currentIntlLocale(), o) : '—')
const fmtDate = (k) => (void locale.value, fmt(k, { day: 'numeric', month: 'short', year: 'numeric' }))
const fmtShort = (k) => (void locale.value, fmt(k, { day: 'numeric', month: 'short' }))
const fmtRange = (p) => `${fmtShort(p.startDate)} – ${fmtDate(p.endDate)}`
const progressText = (p) => (p.progress.total ? t('planning.progress', { a: p.progress.approved, n: p.progress.total }) : t('planning.noAssignment'))

// Rentang: 10 hari sebelum s.d. 24 hari sesudah hari ini, diperluas ke semua rencana, mulai Senin.
const range = computed(() => {
  let a = addDays(props.today, -10)
  let b = addDays(props.today, 24)
  props.plans.forEach((p) => { if (p.startDate && p.startDate < a) a = p.startDate; if (p.endDate && p.endDate > b) b = p.endDate })
  a = addDays(a, -((parseKey(a).getDay() + 6) % 7))
  return { a, n: daysIncl(a, addDays(b, 3)) }
})
const x = (k) => daysIncl(range.value.a, k) - 1
const todayX = computed(() => x(props.today) * dw.value + dw.value / 2 - 1)
const load = computed(() => dailyLoad(props.plans, range.value.a, range.value.n))
const maxLoad = computed(() => Math.max(1, ...load.value.map((d) => d.count)))

const header = computed(() => {
  void locale.value
  return Array.from({ length: range.value.n }, (_, i) => {
    const k = addDays(range.value.a, i)
    const d = parseKey(k)
    const first = d.getDate() === 1 || i === 0
    const mon = fmt(k, { month: 'short' })
    const wd = fmt(k, { weekday: 'short' }).slice(0, 2)
    const html = zoom.value === 'week'
      ? (first ? `${mon}<br>${d.getDate()}` : `${wd}<br>${d.getDate()}`)
      : (first ? mon : d.getDay() === 1 ? String(d.getDate()) : '')
    return { key: k, first, html }
  })
})

const lanes = computed(() => GROUP_KEYS.map((key) => ({
  key,
  label: t(`nav.${key}`),
  plans: props.plans.filter((p) => p.group === key).sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)))
})))

// Gulir awal: garis hari ini di sekitar sepertiga kiri area waktu.
async function scrollToToday() {
  await nextTick()
  if (scroller.value) scroller.value.scrollLeft = Math.max(0, todayX.value - 220)
}
onMounted(scrollToToday)
watch(zoom, scrollToToday)
</script>
