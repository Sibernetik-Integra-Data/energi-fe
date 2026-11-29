<template>
  <MdModal :open="open" :title="editItem ? t('planning.form.editTitle') : t('planning.form.addTitle')"
    :subtitle="editItem ? t('planning.form.editSubtitle') : t('planning.form.addSubtitle')" size="lg" as-form
    @close="emit('close')" @submit="submit">
    <!-- 1 · Sumber sensus -->
    <fieldset class="pl-sec">
      <legend>{{ t('planning.form.secSensus') }}</legend>
      <p v-if="editItem" class="pl-lock"><MdIcon name="info" :size="16" /> {{ t('planning.form.locked') }}</p>

      <div class="pl-fld">
        <span id="pl-sen-l" class="pl-lbl">{{ t('planning.form.pickSensus') }}</span>
        <div v-if="!editItem" class="pl-sen-tools">
          <label class="md-search pl-sen-search">
            <MdIcon name="search" />
            <input v-model.trim="q" type="search" :placeholder="t('planning.form.searchSensus')" :aria-label="t('planning.form.searchSensus')" @keydown.enter.prevent />
          </label>
          <label class="pl-check"><input v-model="onlyOpen" type="checkbox"> {{ t('planning.form.onlyOpen') }}</label>
        </div>
        <div class="pl-sen-list" role="radiogroup" aria-labelledby="pl-sen-l" :aria-describedby="`pl-sen-h pl-sen-c${errors.sensusId ? ' pl-sen-e' : ''}`">
          <p v-if="catalogLoading" class="pl-muted">{{ t('planning.form.loadingSensus') }}</p>
          <p v-else-if="!shown.length" class="pl-sen-empty">
            {{ q ? t('planning.form.noSensusMatch', { q }) : t('planning.form.allPlanned') }}
            <button v-if="onlyOpen" type="button" class="md-btn md-btn--sm" @click="onlyOpen = false">{{ t('planning.form.showAllSensus') }}</button>
          </p>
          <label v-for="s in shown" :key="s.id" class="pl-sen-card" :class="{ 'is-full': !editItem && !s.open }">
            <input v-model="form.sensusId" type="radio" name="pl-sensus" :value="s.id" :disabled="!!editItem || (!s.open && s.id !== form.sensusId)" @change="onSensus">
            <span class="pl-sen-body">
              <span class="pl-sen-top">
                <b>{{ t('planning.form.sensusOf', { date: fmtSensus(s.date) }) }}</b>
                <span class="pl-sen-badge" :class="s.open ? 'open' : 'full'">{{ s.open ? t('planning.form.openCount', { n: s.open }) : t('planning.form.fullyPlanned') }}</span>
              </span>
              <small class="pl-sen-by">{{ ago(s.date) }} · {{ t('planning.form.by', { name: userName(s.createdBy) }) }} · {{ t('planning.form.detailCount', { n: s.details.length }) }} · <span class="pl-mono">{{ s.id }}</span></small>
              <span class="pl-sen-jobs">
                <span v-for="d in s.details" :key="d.id" class="pl-sen-job" :class="{ done: d.planned }" :title="d.planned ? t('planning.form.planned') : t('planning.form.notPlanned')">
                  <span class="pl-dot" :style="{ background: groupColor(d.group) }" aria-hidden="true" />{{ d.job || '—' }} <small>{{ d.locations.map((l) => l.petak).join(', ') }}</small>
                </span>
              </span>
            </span>
          </label>
          <button v-if="rest > 0" type="button" class="md-btn md-btn--sm pl-sen-more" @click="limit += PAGE">{{ t('planning.form.showMore', { n: Math.min(rest, PAGE), rest }) }}</button>
        </div>
        <p v-if="!editItem" id="pl-sen-c" class="pl-sen-count" aria-live="polite">{{ countText }}</p>
        <p id="pl-sen-h" class="pl-hint">{{ selectedSensus ? t('planning.form.picked', { date: fmtSensus(selectedSensus.date), name: userName(selectedSensus.createdBy) }) : t('planning.form.pickHint') }}</p>
        <p v-if="errors.sensusId" id="pl-sen-e" class="pl-err" role="alert">{{ errors.sensusId }}</p>
      </div>

      <div class="pl-fld">
        <span id="pl-det-l" class="pl-lbl">{{ t('planning.form.detail') }}</span>
        <p v-if="!selectedSensus" class="pl-hint">{{ t('planning.form.pickSensusFirst') }}</p>
        <div v-else class="pl-opts" role="radiogroup" aria-labelledby="pl-det-l" :aria-describedby="errors.detailId ? 'pl-det-e' : undefined">
          <label v-for="d in selectedSensus.details" :key="d.id" class="pl-opt">
            <input v-model="form.detailId" type="radio" name="pl-detail" :value="d.id" :disabled="!!editItem || (d.planned && d.id !== form.detailId)">
            <span><b><span class="pl-dot" :style="{ background: groupColor(d.group) }" />{{ d.job || '—' }}</b>
              <small>{{ t('planning.plots', { list: d.locations.map((l) => l.petak).join(', ') || '—' }) }}<template v-if="d.description"> · {{ d.description }}</template><template v-if="d.planned && d.id !== form.detailId"> · {{ t('planning.form.planned') }}</template></small></span>
          </label>
        </div>
        <p v-if="errors.detailId" id="pl-det-e" class="pl-err" role="alert">{{ errors.detailId }}</p>
      </div>

      <div v-if="locations.length || selectedDetail" class="pl-locs">
        <span class="pl-lbl">{{ t('planning.form.locations') }}</span>
        <div v-for="(l, i) in locations" :key="i" class="pl-loc">
          <b>{{ l.blok ? t('planning.form.blockPlot', { blok: l.blok, petak: l.petak }) : t('planning.plots', { list: l.petak }) }}</b>
          <span class="pl-chips">
            <span v-for="tp in l.tph" :key="tp" class="pl-chip"><MdIcon name="pin" :size="13" /> {{ tp }}</span>
            <span v-if="!l.tph.length" class="pl-hint">{{ t('planning.form.noTph') }}</span>
          </span>
        </div>
      </div>
    </fieldset>

    <!-- 2 · Jadwal -->
    <fieldset class="pl-sec">
      <legend>{{ t('planning.form.secSchedule') }}</legend>
      <div class="pl-two">
        <div class="pl-fld">
          <label class="pl-lbl" for="pl-start">{{ t('planning.form.start') }}</label>
          <input id="pl-start" v-model="form.startDate" type="date" class="md-input" :class="{ 'is-invalid': errors.startDate }" :aria-describedby="errors.startDate ? 'pl-start-e' : undefined" @change="onStart">
          <p v-if="errors.startDate" id="pl-start-e" class="pl-err" role="alert">{{ errors.startDate }}</p>
        </div>
        <div class="pl-fld">
          <label class="pl-lbl" for="pl-end">{{ t('planning.form.end') }}</label>
          <input id="pl-end" v-model="form.endDate" type="date" class="md-input" :min="form.startDate || undefined" :class="{ 'is-invalid': errors.endDate }" :aria-describedby="`pl-dur${errors.endDate ? ' pl-end-e' : ''}`">
          <p v-if="errors.endDate" id="pl-end-e" class="pl-err" role="alert">{{ errors.endDate }}</p>
        </div>
      </div>
      <div class="pl-dur">
        <span id="pl-dur" class="pl-hint">{{ days ? t('planning.form.duration', { n: days }) : '' }} {{ t('planning.form.rangeHint', { min: MIN_DAYS, max: MAX_DAYS }) }}</span>
        <span class="pl-chips" role="group" :aria-label="t('planning.form.presets')">
          <button v-for="n in PRESETS" :key="n" type="button" class="pl-preset" :aria-pressed="days === n" @click="preset(n)">{{ t('planning.days', { n }) }}</button>
        </span>
      </div>
    </fieldset>

    <!-- 3 · Catatan -->
    <fieldset class="pl-sec">
      <legend>{{ t('planning.form.secNotes') }}</legend>
      <div class="pl-fld">
        <label class="pl-lbl" for="pl-notes">{{ t('planning.form.notes') }} <span class="pl-muted">({{ t('planning.form.optional') }})</span></label>
        <textarea id="pl-notes" v-model="form.notes" class="md-input" rows="3" :maxlength="NOTES_MAX" style="resize: vertical" :aria-describedby="'pl-notes-c'" />
        <p id="pl-notes-c" class="pl-hint pl-right">{{ form.notes.length }}/{{ NOTES_MAX }}</p>
      </div>
    </fieldset>

    <p class="pl-preview" aria-live="polite">
      <MdIcon :name="selectedDetail ? 'check' : 'info'" :size="16" />
      <span v-if="selectedDetail">{{ t('planning.form.preview', { job: selectedDetail.job, plots: selectedDetail.locations.map((l) => l.petak).join(', ') || '—' }) }}<template v-if="days > 0"> · {{ t('planning.days', { n: days }) }}</template></span>
      <span v-else>{{ t('planning.form.previewEmpty') }}</span>
    </p>
    <div v-if="saveError" class="md-modal__error" role="alert">{{ saveError }}</div>

    <template #footer>
      <button type="button" class="md-btn" :disabled="saving" @click="emit('close')">{{ t('planning.form.cancel') }}</button>
      <button type="submit" class="md-btn md-btn--primary" :disabled="saving"><MdIcon name="check" />{{ saving ? t('planning.form.saving') : editItem ? t('planning.form.saveChanges') : t('planning.form.save') }}</button>
    </template>
  </MdModal>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { currentIntlLocale } from '../../../i18n'
import { useUserNames } from '../../../auth/useUserNames'
import { MdIcon, MdModal } from '../../shared/masterdata-ui'
import { MAX_DAYS, MIN_DAYS, NOTES_MAX, addDays, catalogText, daysIncl, parseKey, validatePlanForm } from '../planData'
import { groupColor } from '../planUi'

const PAGE = 5
const PRESETS = [7, 14, 21, 31]
const props = defineProps({
  open: { type: Boolean, default: false },
  editItem: { type: Object, default: null },
  catalog: { type: Array, default: () => [] },
  catalogLoading: { type: Boolean, default: false },
  prefill: { type: Object, default: null }, // { sensusId, detailId, startDate, endDate }
  today: { type: String, required: true },
  onSave: { type: Function, required: true } // (id|null, payload) => Promise
})
const emit = defineEmits(['close', 'saved'])
const { t, locale } = useI18n()
const { userName } = useUserNames()

const empty = () => ({ sensusId: '', detailId: null, startDate: '', endDate: '', notes: '' })
const form = reactive(empty())
const errors = reactive({})
const saving = ref(false)
const saveError = ref('')
const q = ref('')
const onlyOpen = ref(true)
const limit = ref(PAGE)

watch(() => props.open, (v) => {
  if (!v) return
  const e = props.editItem
  const p = props.prefill
  Object.assign(form, empty(), e ? {
    sensusId: e.sensusId || '', detailId: e.sensusDetailId ?? null, startDate: e.startDate || '', endDate: e.endDate || '', notes: e.notes || ''
  } : p ? { sensusId: p.sensusId || '', detailId: p.detailId ?? null, startDate: p.startDate || '', endDate: p.endDate || '' } : {})
  Object.keys(errors).forEach((k) => delete errors[k])
  saveError.value = ''
  q.value = ''
  onlyOpen.value = true
  limit.value = PAGE
}, { immediate: true })

const fmt = (k, o) => (k ? parseKey(k).toLocaleDateString(currentIntlLocale(), o) : '—')
const fmtSensus = (k) => (void locale.value, fmt(k, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))
const ago = (k) => {
  if (!k) return ''
  const n = daysIncl(k, props.today) - 1
  return n <= 0 ? t('planning.form.agoToday') : n === 1 ? t('planning.form.agoYesterday') : t('planning.form.agoDays', { n })
}

// Daftar sensus: bawaan hanya yang masih punya rincian belum direncanakan; bisa dicari; 5 dulu.
// Sensus terpilih selalu tampil. Saat mengubah rencana hanya sensus rencana itu.
const editSensus = computed(() => {
  if (!props.editItem) return null
  const found = props.catalog.find((s) => s.id === props.editItem.sensusId)
  if (found) return found
  return { id: props.editItem.sensusId, date: props.editItem.sensusDate, createdBy: '', open: 0, details: [{
    id: props.editItem.sensusDetailId, job: props.editItem.jobType, group: props.editItem.group, description: props.editItem.sensusDescription || '',
    locations: props.editItem.locations || [], planned: true
  }] }
})
const matches = computed(() => {
  if (editSensus.value) return [editSensus.value]
  const needle = q.value.toLowerCase()
  return props.catalog.filter((s) => (!onlyOpen.value || s.open > 0 || s.id === form.sensusId) &&
    (!needle || catalogText(s, [fmtSensus(s.date), userName(s.createdBy)]).includes(needle)))
})
const shown = computed(() => {
  const list = matches.value.slice(0, limit.value)
  const sel = matches.value.find((s) => s.id === form.sensusId)
  return sel && !list.includes(sel) ? [...list, sel] : list
})
const rest = computed(() => matches.value.length - shown.value.length)
const countText = computed(() => {
  const total = props.catalog.length
  const hidden = total - props.catalog.filter((s) => s.open > 0).length
  return onlyOpen.value && hidden
    ? t('planning.form.countHidden', { shown: shown.value.length, total, hidden })
    : t('planning.form.count', { shown: shown.value.length, total })
})

const selectedSensus = computed(() => (editSensus.value || props.catalog.find((s) => s.id === form.sensusId)) || null)
const selectedDetail = computed(() => selectedSensus.value?.details.find((d) => d.id === form.detailId) || null)
const locations = computed(() => selectedDetail.value?.locations || props.editItem?.locations || [])
const days = computed(() => (form.startDate && form.endDate ? daysIncl(form.startDate, form.endDate) : 0))

function onSensus() {
  form.detailId = null
  delete errors.sensusId
  delete errors.detailId
}
watch(() => form.detailId, () => { delete errors.detailId })
// Tanggal mulai bawaan: tanggal sensus bila masih di depan, selain itu hari ini.
watch(() => form.detailId, (id) => {
  if (!id || form.startDate || props.editItem) return
  const s = selectedSensus.value
  form.startDate = s?.date && s.date > props.today ? s.date : props.today
})
function onStart() {
  delete errors.startDate
  if (form.startDate && !form.endDate) form.endDate = addDays(form.startDate, MIN_DAYS - 1)
}
function preset(n) {
  if (!form.startDate) form.startDate = props.today
  form.endDate = addDays(form.startDate, n - 1)
  delete errors.endDate
}

async function submit() {
  Object.keys(errors).forEach((k) => delete errors[k])
  saveError.value = ''
  const v = validatePlanForm(form, {
    editing: Boolean(props.editItem),
    sensusDate: selectedSensus.value?.date || '',
    detailPlanned: Boolean(selectedDetail.value?.planned) && !props.editItem
  })
  if (!v.ok) {
    for (const [k, code] of Object.entries(v.errors)) errors[k] = t(`planning.form.error.${code}`, { min: MIN_DAYS, max: MAX_DAYS, n: v.days ?? 0, date: fmtSensus(selectedSensus.value?.date), max2: NOTES_MAX })
    return
  }
  saving.value = true
  try {
    const payload = { start_date: form.startDate, end_date: form.endDate }
    if (form.notes) payload.notes = form.notes
    if (props.editItem) await props.onSave(props.editItem.id, payload)
    else await props.onSave(null, { ...payload, sensus_detail_id: form.detailId })
    emit('saved')
    emit('close')
  } catch (err) {
    saveError.value = err?.message || t('planning.form.saveFailed')
  } finally {
    saving.value = false
  }
}
</script>
