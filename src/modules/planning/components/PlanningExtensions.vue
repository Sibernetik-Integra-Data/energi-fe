<template>
  <!-- Pengajuan Penambahan Hari dari Mandor (DEP-02, 30 Nov 2026). Setuju = akhir rencana diperpanjang. -->
  <section v-if="items.length" class="pl-ext md-panel" aria-labelledby="pl-ext-title">
    <header class="pl-ext__head">
      <MdIcon name="clock" :size="18" />
      <h2 id="pl-ext-title">{{ t('planning.ext.title') }}</h2>
      <MdBadge tone="warning">{{ items.length }}</MdBadge>
      <span class="pl-muted pl-small">{{ t('planning.ext.subtitle') }}</span>
    </header>
    <ul class="pl-ext__list">
      <li v-for="r in items" :key="r.id" class="pl-ext__item">
        <div class="pl-ext__main">
          <b>{{ r.job || '—' }}</b>
          <span class="pl-muted pl-small">{{ t('planning.ext.by', { name: userName(r.requested_by), date: fmtDay(r.requested_at) }) }}</span>
          <span class="pl-ext__dates">
            {{ fmtDay(r.plan_start_date) }} – <s>{{ fmtDay(r.plan_end_date) }}</s>
            <span class="pl-ext__arrow" aria-hidden="true">→</span> <b>{{ fmtDay(r.requested_end_date) }}</b>
            <MdBadge tone="info">{{ t('planning.ext.plusDays', { n: plusDays(r) }) }}</MdBadge>
          </span>
          <q class="pl-ext__reason">{{ r.reason }}</q>
        </div>
        <div v-if="canWrite" class="pl-ext__actions">
          <button type="button" class="md-btn md-btn--sm" :disabled="busyId === r.id" @click="askReject(r)"><MdIcon name="x" />{{ t('planning.ext.reject') }}</button>
          <button type="button" class="md-btn md-btn--primary md-btn--sm" :disabled="busyId === r.id" @click="approve(r)"><MdIcon name="check" />{{ t('planning.ext.approve') }}</button>
        </div>
      </li>
    </ul>
    <p v-if="error" class="pl-banner" role="alert">{{ error }}</p>

    <MdModal :open="!!rejecting" :title="t('planning.ext.rejectTitle')" :subtitle="rejecting ? `${rejecting.job} · ${fmtDay(rejecting.requested_end_date)}` : ''" size="sm" @close="rejecting = null">
      <label class="pl-field">
        <span>{{ t('planning.ext.rejectReason') }}</span>
        <textarea v-model.trim="rejectNotes" rows="3" maxlength="1000" />
      </label>
      <template #footer>
        <button type="button" class="md-btn" @click="rejecting = null">{{ t('mdui.cancel') }}</button>
        <button type="button" class="md-btn md-btn--danger" :disabled="!rejectNotes || busyId === rejecting?.id" @click="reject">{{ t('planning.ext.reject') }}</button>
      </template>
    </MdModal>
  </section>
</template>

<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { MdBadge, MdIcon, MdModal } from '../../shared/masterdata-ui'
import { useUserNames } from '../../../auth/useUserNames'
import { currentIntlLocale } from '../../../i18n'
import { daysIncl } from '../planData'

const props = defineProps({
  items: { type: Array, default: () => [] },
  canWrite: { type: Boolean, default: false },
  onReview: { type: Function, required: true }
})
const emit = defineEmits(['reviewed'])
const { t, locale } = useI18n()
const { userName } = useUserNames()

const busyId = ref(null)
const error = ref('')
const rejecting = ref(null)
const rejectNotes = ref('')

const fmtDay = (v) => {
  void locale.value
  if (!v) return '—'
  const s = String(v)
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00`) : new Date(s)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString(currentIntlLocale(), { day: 'numeric', month: 'short', year: 'numeric' })
}
const plusDays = (r) => Math.max(0, daysIncl(r.plan_end_date, r.requested_end_date) - 1)

async function run(r, decision, notes) {
  busyId.value = r.id
  error.value = ''
  try {
    await props.onReview(r.id, decision, notes)
    emit('reviewed', decision)
    return true
  } catch (err) {
    error.value = err?.message || t('planning.ext.failed')
    return false
  } finally {
    busyId.value = null
  }
}
const approve = (r) => run(r, 'approve', '')
function askReject(r) { rejecting.value = r; rejectNotes.value = '' }
async function reject() {
  if (!rejecting.value || !rejectNotes.value) return
  if (await run(rejecting.value, 'reject', rejectNotes.value)) rejecting.value = null
}
</script>

<style scoped>
.pl-ext { padding: 14px 16px; border-left: 4px solid var(--warning); }
.pl-ext__head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; color: var(--warning); }
.pl-ext__head h2 { margin: 0; font-size: 15px; color: var(--text); }
.pl-ext__list { list-style: none; margin: 10px 0 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.pl-ext__item { display: flex; gap: 12px; align-items: center; justify-content: space-between; flex-wrap: wrap; padding: 10px 12px; border: 1px solid var(--border); border-radius: 12px; }
.pl-ext__main { display: flex; flex-direction: column; gap: 3px; font-size: 13px; min-width: 0; }
.pl-ext__dates { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.pl-ext__dates s { color: var(--text-muted); }
.pl-ext__arrow { color: var(--text-muted); }
.pl-ext__reason { color: var(--text-muted); font-style: italic; }
.pl-ext__actions { display: flex; gap: 8px; }
.pl-field { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 6px; font-size: 13px; }
.pl-field textarea { width: 100%; padding: 8px 10px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); color: var(--text); font: inherit; }
</style>
