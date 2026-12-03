<template>
  <aside class="cx" :aria-label="t('chat.contextLabel')">
    <!-- Penugasan -->
    <section v-if="detail?.plan_id" class="cx__card">
      <h3>{{ t('chat.ctx.task') }}</h3>
      <p v-if="planLoading" class="cx__muted">{{ t('chat.loading') }}</p>
      <p v-else-if="planError" class="cx__muted">{{ t('chat.ctx.taskError') }}</p>
      <template v-else-if="plan">
        <strong class="cx__job">{{ plan.sensus_detail?.type_of_work?.name || detail.title }}</strong>
        <dl class="cx__kv">
          <dt>{{ t('chat.ctx.blocks') }}</dt><dd>{{ blockNames || '—' }}</dd>
          <dt>{{ t('chat.ctx.period') }}</dt><dd>{{ period }}</dd>
          <dt>{{ t('chat.ctx.status') }}</dt><dd>{{ statusText }}</dd>
          <dt>{{ t('chat.ctx.sensus') }}</dt><dd>{{ plan.id_sensus || '—' }}</dd>
        </dl>
        <div class="cx__prog" role="progressbar" :aria-valuenow="progress" aria-valuemin="0" aria-valuemax="100"
          :aria-label="t('chat.ctx.progress', { n: approved, total: labors.length })">
          <i :style="{ width: `${progress}%` }"></i>
        </div>
        <p class="cx__muted">{{ t('chat.ctx.progress', { n: approved, total: labors.length }) }}</p>
        <RouterLink class="cx__btn" :to="detailTarget">📋 {{ t('chat.ctx.openDetail') }}</RouterLink>
      </template>
    </section>

    <!-- Laporan menunggu verifikasi -->
    <section v-if="waiting.length" class="cx__card cx__card--action">
      <h3>{{ t('chat.ctx.waiting', { n: waiting.length }) }}</h3>
      <div v-for="l in waiting" :key="l.id" class="cx__report">
        <div class="cx__report-head">
          <strong>{{ nameOf(l.user_id) }}</strong>
          <span class="cx__muted">{{ l.point_date || '' }}</span>
        </div>
        <p v-if="l.report_notes" class="cx__note">“{{ l.report_notes }}”</p>
        <template v-if="canReview">
          <div v-if="returning === l.id" class="cx__return">
            <label :for="`ret-${l.id}`">{{ t('chat.ctx.returnReason') }}</label>
            <textarea :id="`ret-${l.id}`" v-model="reason" rows="2" maxlength="500"></textarea>
            <div class="cx__row">
              <button type="button" class="cx__btn cx__btn--pri" :disabled="busyId === l.id || !reason.trim()" @click="review(l, 'reject')">
                {{ t('chat.ctx.sendReturn') }}</button>
              <button type="button" class="cx__btn" :disabled="busyId === l.id" @click="returning = null">{{ t('chat.cancel') }}</button>
            </div>
          </div>
          <div v-else class="cx__row">
            <button type="button" class="cx__btn cx__btn--pri" :disabled="busyId === l.id" @click="review(l, 'approve')">✓ {{ t('chat.ctx.approve') }}</button>
            <button type="button" class="cx__btn" :disabled="busyId === l.id" @click="startReturn(l)">↩ {{ t('chat.ctx.return') }}</button>
          </div>
        </template>
      </div>
      <p v-if="!canReview" class="cx__muted">{{ t('chat.ctx.reviewByMandor') }}</p>
    </section>

    <!-- Pengaturan pribadi -->
    <section class="cx__card">
      <h3>{{ t('chat.ctx.settings') }}</h3>
      <div class="cx__row">
        <button type="button" class="cx__btn" :aria-pressed="!!summary?.pinned" :disabled="busy" @click="togglePin">
          📌 {{ summary?.pinned ? t('chat.ctx.unpin') : t('chat.ctx.pin') }}</button>
        <button v-if="summary?.muted" type="button" class="cx__btn" :disabled="busy" @click="setMute(null)">🔔 {{ t('chat.ctx.unmute') }}</button>
        <button v-else type="button" class="cx__btn" :disabled="busy" @click="setMute(eightHours())">🔕 {{ t('chat.ctx.mute8h') }}</button>
      </div>
    </section>

    <!-- Anggota -->
    <section class="cx__card">
      <h3>{{ t('chat.members', { n: detail?.members?.length || 0 }) }}</h3>
      <ul class="cx__members">
        <li v-for="m in detail?.members || []" :key="m.user_id">
          <span class="cx__av" aria-hidden="true">{{ initialsOf(m.name) }}</span>
          <span>{{ m.name || '—' }}<template v-if="m.user_id === me"> ({{ t('chat.you') }})</template></span>
          <small v-if="m.role && m.role !== 'member'" class="cx__muted">{{ m.role }}</small>
        </li>
      </ul>
    </section>

    <!-- Foto -->
    <section class="cx__card">
      <h3>{{ t('chat.ctx.photos') }}</h3>
      <p v-if="!photos.length" class="cx__muted">{{ t('chat.ctx.noPhotos') }}</p>
      <div v-else class="cx__gal">
        <figure v-for="p in photos" :key="p.id">
          <ChatMedia :path="p.media.path" kind="image" :mime="p.media.mime || ''" :alt="p.body || t('chat.photo')" />
          <figcaption v-if="p.block || p.tph">{{ [p.block?.name, p.tph?.name].filter(Boolean).join(' · ') }}</figcaption>
        </figure>
      </div>
    </section>

    <!-- Moderasi -->
    <section v-if="moderator" class="cx__card">
      <h3>{{ t('chat.ctx.moderation') }}</h3>
      <p v-if="reportsLoading" class="cx__muted">{{ t('chat.loading') }}</p>
      <p v-else-if="!reports.length" class="cx__muted">{{ t('chat.ctx.noReports') }}</p>
      <RouterLink to="/chat/moderasi" class="cx__btn">🛡️ {{ t('chat.mod.openAll') }}</RouterLink>
      <div v-for="r in reports" :key="r.id" class="cx__report">
        <div class="cx__report-head">
          <strong>{{ r.message.sender?.name || '—' }}</strong>
          <span class="cx__muted">{{ t('chat.ctx.reportedBy', { name: r.reporter?.name || '—' }) }}</span>
        </div>
        <p class="cx__note">{{ r.message.deleted ? t('chat.deleted') : (r.message.body || t(`chat.${r.message.kind === 'image' ? 'photo' : r.message.kind === 'voice' ? 'voice' : 'location'}`)) }}</p>
        <p class="cx__muted">{{ t('chat.ctx.reason') }}: {{ r.reason }}</p>
        <div class="cx__row">
          <button type="button" class="cx__btn" :disabled="busyId === `r${r.id}`" @click="handle(r, 'dismissed')">{{ t('chat.ctx.dismiss') }}</button>
          <button type="button" class="cx__btn cx__btn--danger" :disabled="busyId === `r${r.id}` || r.message.deleted"
            @click="handle(r, 'actioned', true)">🗑 {{ t('chat.ctx.deleteReported') }}</button>
        </div>
      </div>
    </section>
  </aside>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import * as api from '../api'
import { chat, myUserId, refreshConversations } from '../store'
import { canModerate, canReviewReports } from '../roles'
import { initialsOf } from '../format'
import { targetPath } from '../../shared/notification/model'
import { currentIntlLocale } from '../../../i18n'
import ChatMedia from './ChatMedia.vue'
import { planStatus } from '../../planning/planData'
import { useToast } from '../../../utils/toast'

const props = defineProps({
  detail: { type: Object, default: null },
  messages: { type: Array, default: () => [] }
})
const { t, te } = useI18n()
const toast = useToast()
const me = myUserId()
const canReview = canReviewReports()
const moderator = canModerate()

const STATUS_DONE = 3
const STATUS_APPROVED = 5

const summary = computed(() => chat.conversations.find((c) => c.id === props.detail?.id))
const photos = computed(() => props.messages.filter((m) => m.kind === 'image' && !m.deleted && m.media?.path).slice(-12).reverse())
const nameOf = (id) => props.detail?.members?.find((m) => m.user_id === id)?.name || t('chat.ctx.worker')

// ---------------------------------------------------------------- penugasan
const plan = ref(null)
const labors = ref([])
const planLoading = ref(false)
const planError = ref(false)

async function loadPlan() {
  const planId = props.detail?.plan_id
  plan.value = null
  labors.value = []
  if (!planId) return
  planLoading.value = true
  planError.value = false
  try {
    const [p, l] = await Promise.all([api.getPlanning(planId), api.listLabor(planId)])
    plan.value = p
    labors.value = l
  } catch {
    planError.value = true
  } finally {
    planLoading.value = false
  }
}

const blockNames = computed(() => (plan.value?.sensus_detail?.blocks || plan.value?.blocks || [])
  .map((b) => (typeof b === 'object' ? b?.name : b)).filter(Boolean).join(', '))
const fmt = (d) => (d ? new Date(d).toLocaleDateString(currentIntlLocale(), { day: 'numeric', month: 'short' }) : '')
const period = computed(() => [fmt(plan.value?.start_date), fmt(plan.value?.end_date)].filter(Boolean).join(' – ') || '—')
const statusText = computed(() => {
  const p = plan.value
  if (!p) return '—'
  // Sama dengan halaman Perencanaan: status diturunkan dari status + tanggal.
  const day = (v) => (v ? new Date(v).toLocaleDateString('sv-SE') : '')
  const s = planStatus({ status: p.status, startDate: day(p.start_date), endDate: day(p.end_date),
    actualStartDate: day(p.actual_start_date), actualEndDate: day(p.actual_end_date) })
  return s && te(`planning.status.${s}`) ? t(`planning.status.${s}`) : (s || '—')
})
const approved = computed(() => labors.value.filter((l) => Number(l.is_accept) === STATUS_APPROVED).length)
const progress = computed(() => (labors.value.length ? Math.round((approved.value / labors.value.length) * 100) : 0))
const waiting = computed(() => labors.value.filter((l) => Number(l.is_accept) === STATUS_DONE))
const detailTarget = computed(() => targetPath({
  group_of_work: plan.value?.sensus_detail?.type_of_work?.group_of_work, plan_id: props.detail?.plan_id
}))

const returning = ref(null)
const reason = ref('')
const busyId = ref(null)
function startReturn(l) { returning.value = l.id; reason.value = '' }

async function review(l, decision) {
  busyId.value = l.id
  try {
    await api.reviewReport(l.id, decision, decision === 'reject' ? reason.value.trim() : '')
    toast.show(decision === 'approve' ? t('chat.ctx.approved') : t('chat.ctx.returned'), 'success')
    returning.value = null
    labors.value = await api.listLabor(props.detail.plan_id)
  } catch (e) {
    toast.show(e?.message || t('chat.ctx.reviewFailed'), 'error')
  } finally {
    busyId.value = null
  }
}

// ---------------------------------------------------------------- sematan & bisukan
const busy = ref(false)
const eightHours = () => new Date(Date.now() + 8 * 3600 * 1000).toISOString()

async function togglePin() {
  busy.value = true
  try {
    await api.setPinned(props.detail.id, !summary.value?.pinned)
    await refreshConversations()
  } catch (e) {
    toast.show(e?.message || t('chat.error'), 'error')
  } finally {
    busy.value = false
  }
}

async function setMute(until) {
  busy.value = true
  try {
    await api.mute(props.detail.id, until)
    await refreshConversations()
    toast.show(until ? t('chat.ctx.mutedToast') : t('chat.ctx.unmutedToast'), 'success')
  } catch (e) {
    toast.show(e?.message || t('chat.error'), 'error')
  } finally {
    busy.value = false
  }
}

// ---------------------------------------------------------------- moderasi (semua laporan terbuka)
const reports = ref([])
const reportsLoading = ref(false)
async function loadReports() {
  if (!moderator) return
  reportsLoading.value = true
  try { reports.value = (await api.listReports('open')).filter((r) => r.message?.conversation_id === props.detail?.id) } catch { reports.value = [] } finally { reportsLoading.value = false }
}
async function handle(r, status, del = false) {
  busyId.value = `r${r.id}`
  try {
    await api.handleReport(r.id, status, del)
    reports.value = reports.value.filter((x) => x.id !== r.id)
    toast.show(del ? t('chat.mod.deletedToast') : t('chat.mod.dismissedToast'), 'success')
  } catch (e) {
    toast.show(e?.message || t('chat.error'), 'error')
  } finally {
    busyId.value = null
  }
}

watch(() => props.detail?.id, () => { void loadPlan(); void loadReports() }, { immediate: true })
watch(() => chat.reportsRev, () => { void loadReports() })
// Laporan baru atau keputusan dari HP: pesan sistem masuk ke utas → segarkan daftar laporan.
watch(() => props.messages.length, (n, o) => { if (o && n > o && props.detail?.plan_id) void api.listLabor(props.detail.plan_id).then((l) => { labors.value = l }).catch(() => {}) })
</script>

<style scoped>
.cx { overflow: auto; padding: 16px; background: var(--surface); border-left: 1px solid var(--border); display: grid; align-content: start; gap: 12px; }
.cx__card { border: 1px solid var(--border); border-radius: var(--radius-md, 12px); padding: 14px; background: var(--surface); }
.cx__card--action { background: var(--brand-soft); border-color: color-mix(in srgb, var(--brand) 40%, transparent); }
.cx__card h3 { margin: 0 0 10px; font-size: 12px; letter-spacing: .07em; text-transform: uppercase; color: var(--text-soft); }
.cx__job { display: block; font-size: 15px; margin-bottom: 8px; }
.cx__kv { display: grid; grid-template-columns: 80px 1fr; gap: 6px 10px; margin: 0; font-size: 13px; }
.cx__kv dt { color: var(--text-muted); }
.cx__kv dd { margin: 0; word-break: break-word; }
.cx__prog { height: 8px; border-radius: 4px; background: var(--surface-muted); overflow: hidden; margin: 12px 0 4px; }
.cx__prog i { display: block; height: 100%; background: var(--brand); }
.cx__muted { margin: 0; font-size: 12.5px; color: var(--text-muted); }
.cx__btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 34px; padding: 0 12px; margin-top: 8px;
  border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; text-decoration: none; }
.cx__btn:hover { border-color: var(--brand); }
.cx__btn:disabled { opacity: .55; cursor: default; }
.cx__btn--pri { background: var(--brand-strong); border-color: transparent; color: var(--on-brand-strong); }
.cx__btn--danger { color: var(--danger); }
.cx__btn:focus-visible { outline: 2px solid var(--focus-ring, var(--brand)); outline-offset: 2px; }
.cx__row { display: flex; flex-wrap: wrap; gap: 8px; }
.cx__row .cx__btn { margin-top: 0; }
.cx__report { padding: 10px 0; border-top: 1px solid color-mix(in srgb, var(--border) 70%, transparent); display: grid; gap: 6px; }
.cx__report:first-of-type { border-top: 0; padding-top: 0; }
.cx__report-head { display: flex; justify-content: space-between; gap: 8px; font-size: 13.5px; }
.cx__note { margin: 0; font-size: 13px; color: var(--text); word-break: break-word; }
.cx__return { display: grid; gap: 6px; font-size: 12.5px; }
.cx__return textarea { width: 100%; resize: vertical; padding: 8px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface); color: var(--text); font: inherit; font-size: 13px; }
.cx__members { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.cx__members li { display: flex; align-items: center; gap: 10px; font-size: 13.5px; }
.cx__av { flex: none; width: 30px; height: 30px; border-radius: 10px; display: grid; place-items: center; font-size: 11px; font-weight: 800; background: var(--surface-muted); }
.cx__gal { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
.cx__gal figure { margin: 0; }
.cx__gal :deep(.cm__img) { width: 100%; height: 110px; max-width: none; }
.cx__gal :deep(.cm__ph) { width: 100%; height: 110px; }
.cx__gal figcaption { font-size: 11px; color: var(--text-muted); margin-top: 2px; }
</style>
