<template>
  <section class="cr" :aria-label="t('chat.roomLabel')">
    <header class="cr__head">
      <button v-if="showBack" type="button" class="cr__icon" :class="{ cr__back: !alwaysBack }" :aria-label="t('chat.back')" @click="emit('back')">←</button>
      <div class="cr__head-text">
        <strong>{{ detail?.title || summary?.title || '…' }}</strong>
        <span v-if="detail">
          <b :class="`k-${detail.kind}`">{{ t(`chat.kind.${detail.kind}`) }}</b>
          · {{ t('chat.members', { n: detail.members?.length || 0 }) }}
        </span>
      </div>
      <slot name="actions" :detail="detail" />
    </header>

    <p v-if="!chat.connected && chat.loaded" class="cr__offline" role="status">{{ t('chat.offline') }}</p>

    <div ref="scroller" class="cr__msgs" @scroll.passive="onScroll">
      <p v-if="loading" class="cr__state">{{ t('chat.loading') }}</p>
      <div v-else-if="error" class="cr__state">
        <!-- 404 = bukan anggota / tidak ada: mencoba lagi tidak akan berhasil. -->
        <p v-if="notMember">{{ t('chat.notMember') }}</p>
        <template v-else>
          <p>{{ t('chat.error') }}</p>
          <button type="button" class="cr__link" @click="load">{{ t('chat.retry') }}</button>
        </template>
      </div>
      <template v-else>
        <div v-if="hasMore" class="cr__older">
          <button type="button" class="cr__link" :disabled="loadingOlder" @click="loadOlder">
            {{ loadingOlder ? t('chat.olderLoading') : t('chat.olderMore') }}
          </button>
        </div>
        <p v-if="!messages.length" class="cr__state">{{ t('chat.noMessages') }}</p>

        <template v-for="(m, i) in messages" :key="m.client_id || m.id">
          <div v-if="i === 0 || dayKey(m.created_at) !== dayKey(messages[i - 1].created_at)" class="cr__day">
            <span>{{ dayLabel(m.created_at) }}</span>
          </div>

          <div v-if="m.kind === 'system'" class="cr__system">{{ m.body }}</div>
          <div v-else class="cr__m" :class="{ 'is-mine': mine(m), 'is-cont': continues(i) }">
            <div class="cr__bubble" :class="{ 'is-deleted': m.deleted, 'is-failed': m._state === 'failed' }">
              <span v-if="!mine(m) && !continues(i) && detail?.kind !== 'direct'" class="cr__who">{{ m.sender_name || '—' }}</span>
              <em v-if="m.deleted" class="cr__deleted">{{ t('chat.deleted') }}</em>
              <template v-else>
                <ChatMedia v-if="(m.kind === 'image' || m.kind === 'voice') && (m.media?.path || m._localUrl)"
                  :path="m.media?.path || ''" :kind="m.kind" :mime="m.media?.mime || ''" :local-url="m._localUrl || ''"
                  :alt="m.body || t('chat.photo')" />
                <span v-if="m.kind === 'image' && (m.block || m.tph)" class="cr__tag">📍 {{ [m.block?.name, m.tph?.name].filter(Boolean).join(' · ') }}</span>
                <a v-if="m.kind === 'location' && m.location" class="cr__loc" target="_blank" rel="noopener"
                  :href="`https://www.google.com/maps?q=${m.location.lat},${m.location.lng}`">
                  📍 {{ t('chat.location') }} · {{ m.location.lat.toFixed(5) }}, {{ m.location.lng.toFixed(5) }}
                </a>
                <span v-if="m.body" class="cr__body">{{ m.body }}</span>
              </template>
              <span class="cr__meta">
                <template v-if="m._state === 'sending'">{{ t('chat.sending') }}</template>
                <template v-else-if="m._state === 'failed'">
                  {{ t('chat.failed') }} · <button type="button" class="cr__link" @click="retry(m)">{{ t('chat.resend') }}</button>
                </template>
                <time v-else :datetime="m.created_at">{{ clock(m.created_at) }}</time>
              </span>
            </div>
            <button v-if="canDelete(m)" type="button" class="cr__more" :aria-label="t('chat.delete')" :title="t('chat.delete')"
              @click="askDelete(m)">🗑</button>
            <button v-if="canReport(m)" type="button" class="cr__more" :aria-label="t('chat.report')" :title="t('chat.report')"
              @click="askReport(m)">⚑</button>
          </div>
        </template>
      </template>
    </div>

    <footer v-if="!notMember" class="cr__composer">
      <p v-if="detail && !detail.can_send" class="cr__readonly">
        {{ detail.closed ? t('chat.readOnlyClosed') : t('chat.readOnlyAnnouncement') }}
      </p>
      <form v-else class="cr__form" @submit.prevent="sendText">
        <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="onPhoto" />
        <button type="button" class="cr__icon" :aria-label="t('chat.attachPhoto')" :title="t('chat.attachPhoto')"
          :disabled="!detail" @click="fileInput?.click()">📷</button>
        <textarea ref="input" v-model="draft" rows="1" maxlength="4000" :placeholder="t('chat.placeholder')"
          :aria-label="t('chat.placeholder')" :title="t('chat.composerHint')" :disabled="!detail"
          @keydown.enter.exact.prevent="sendText" @input="grow"></textarea>
        <button type="submit" class="cr__send" :disabled="!detail || !draft.trim()">{{ t('chat.send') }}</button>
      </form>
    </footer>

    <MdConfirm :open="!!toDelete" :title="t('chat.delete')" :confirm-label="t('chat.delete')" :busy="deleting"
      :error="deleteError" @cancel="toDelete = null" @confirm="doDelete">
      {{ t('chat.deleteConfirm') }}
    </MdConfirm>

    <MdModal as-form :open="!!toReport" :title="t('chat.report')" size="sm" @close="!reporting && (toReport = null)" @submit="doReport">
      <label class="cr__label" for="cr-report-reason">{{ t('chat.reportReason') }}</label>
      <textarea id="cr-report-reason" v-model="reportReason" class="cr__reason" rows="3" maxlength="500"></textarea>
      <p v-if="reportError" class="cr__error" role="alert">{{ reportError }}</p>
      <template #footer>
        <button type="button" class="md-btn" :disabled="reporting" @click="toReport = null">{{ t('chat.cancel') }}</button>
        <button type="submit" class="md-btn md-btn--primary" :disabled="reporting || !reportReason.trim()">{{ t('chat.reportSend') }}</button>
      </template>
    </MdModal>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import * as api from '../api'
import { chat, clearUnread, myUserId, onChatEvent, refreshConversations } from '../store'
import { clock, dayKey, dayLabel } from '../format'
import ChatMedia from './ChatMedia.vue'
import MdConfirm from '../../shared/masterdata-ui/MdConfirm.vue'
import MdModal from '../../shared/masterdata-ui/MdModal.vue'
import { useToast } from '../../../utils/toast'
import { canModerate } from '../roles'

const props = defineProps({
  conversationId: { type: Number, required: true },
  showBack: { type: Boolean, default: false },
  alwaysBack: { type: Boolean, default: false }
})
const emit = defineEmits(['back', 'loaded', 'messages'])
const { t } = useI18n()
const toast = useToast()

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const IMAGE_MAX = 10 * 1024 * 1024
const DELETE_WINDOW_MS = 15 * 60 * 1000

const detail = ref(null)
const messages = ref([])
const hasMore = ref(false)
const loading = ref(true)
const loadingOlder = ref(false)
const error = ref(null)
const notMember = computed(() => Number(error.value?.code) === 404)
const draft = ref('')
const scroller = ref(null)
const input = ref(null)
const fileInput = ref(null)
const toDelete = ref(null)
const deleting = ref(false)
const deleteError = ref('')
const me = myUserId()

const summary = computed(() => chat.conversations.find((c) => c.id === props.conversationId))
const lastServerId = () => {
  for (let i = messages.value.length - 1; i >= 0; i--) if (messages.value[i].id > 0) return messages.value[i].id
  return 0
}

const mine = (m) => m.sender_id === me
const continues = (i) => {
  const a = messages.value[i - 1], b = messages.value[i]
  return !!a && a.kind !== 'system' && a.sender_id === b.sender_id && dayKey(a.created_at) === dayKey(b.created_at) &&
    new Date(b.created_at) - new Date(a.created_at) < 5 * 60 * 1000
}
const moderator = canModerate()
// Pengirim dalam 15 menit; Admin/Owner kapan saja (server memeriksa lagi).
const canDelete = (m) => m.id > 0 && !m.deleted && m.kind !== 'system' &&
  (moderator || (mine(m) && Date.now() - new Date(m.created_at).getTime() < DELETE_WINDOW_MS))
const canReport = (m) => !mine(m) && m.id > 0 && !m.deleted && m.kind !== 'system'

const toReport = ref(null)
const reportReason = ref('')
const reporting = ref(false)
const reportError = ref('')
function askReport(m) { toReport.value = m; reportReason.value = ''; reportError.value = '' }
async function doReport() {
  const reason = reportReason.value.trim()
  if (!toReport.value || !reason) return
  reporting.value = true
  try {
    const r = await api.reportMessage(toReport.value.id, reason)
    toReport.value = null
    chat.reportsRev++
    // Server menolak laporan ganda dari pelapor yang sama tanpa galat.
    if (r?.duplicate) toast.show(t('chat.reportedAlready'), 'info')
    else toast.show(t('chat.reported'), 'success')
  } catch (e) {
    reportError.value = e?.message || t('chat.error')
  } finally {
    reporting.value = false
  }
}

// Panel konteks (layar penuh) memakai pesan yang sudah dimuat untuk galeri foto.
watch(messages, (v) => emit('messages', v), { deep: true })
watch(detail, (d) => { if (d) emit('loaded', d) })

let seq = 0
async function load() {
  const id = props.conversationId
  const mySeq = ++seq
  loading.value = true
  error.value = null
  try {
    const [d, page] = await Promise.all([api.getConversation(id), api.listMessages(id)])
    if (mySeq !== seq) return
    detail.value = d
    messages.value = page.items
    hasMore.value = page.hasMore

    await scrollToEnd()
    void read()
  } catch (e) {
    if (mySeq === seq) error.value = e
  } finally {
    if (mySeq === seq) loading.value = false
  }
}

async function read() {
  const last = lastServerId()
  if (!last || document.visibilityState !== 'visible') return
  try {
    await api.markRead(props.conversationId, last)
    clearUnread(props.conversationId)
  } catch { /* diam: ditandai lagi saat pesan berikutnya */ }
}

async function loadOlder() {
  const first = messages.value.find((m) => m.id > 0)
  if (!first || loadingOlder.value) return
  loadingOlder.value = true
  const el = scroller.value
  const before = el ? el.scrollHeight - el.scrollTop : 0
  try {
    const page = await api.listMessages(props.conversationId, { before: first.id })
    messages.value = [...page.items, ...messages.value]
    hasMore.value = page.hasMore
    await nextTick()
    if (el) el.scrollTop = el.scrollHeight - before
  } catch {
    toast.show(t('chat.error'), 'error')
  } finally {
    loadingOlder.value = false
  }
}

function onScroll() {
  const el = scroller.value
  if (el && el.scrollTop < 40 && hasMore.value && !loadingOlder.value) void loadOlder()
}

const nearBottom = () => {
  const el = scroller.value
  return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 120
}
async function scrollToEnd() {
  await nextTick()
  const el = scroller.value
  if (el) el.scrollTop = el.scrollHeight
}

/** Ambil pesan baru setelah id terakhir (sinyal realtime). */
async function catchUp() {
  const after = lastServerId()
  try {
    const stick = nearBottom()
    const page = await api.listMessages(props.conversationId, after ? { after } : {})
    const known = new Set(messages.value.map((m) => m.client_id || `id${m.id}`))
    const fresh = page.items.filter((m) => !known.has(m.client_id || `id${m.id}`))
    if (!fresh.length) return
    messages.value = [...messages.value, ...fresh]
    if (stick) await scrollToEnd()
    void read()
  } catch { /* sinyal berikutnya mencoba lagi */ }
}

const off = onChatEvent((ev) => {
  if (ev.type === 'resync') { void load(); return }
  if (Number(ev.conversation_id) !== props.conversationId) return
  if (ev.type === 'message.created') void catchUp()
  else if (ev.type === 'message.deleted') {
    const m = messages.value.find((x) => x.id === Number(ev.message_id))
    if (m) Object.assign(m, { deleted: true, body: null, media: null, location: null, block: null, tph: null })
  } else if (ev.type === 'conversation.updated') {
    api.getConversation(props.conversationId).then((d) => { detail.value = d }).catch(() => {})
  }
})
function onVisible() { if (document.visibilityState === 'visible') void read() }
document.addEventListener('visibilitychange', onVisible)
onBeforeUnmount(() => { off(); document.removeEventListener('visibilitychange', onVisible) })

// ---------------------------------------------------------------- kirim

function pending(kind, extra = {}) {
  return {
    id: 0, client_id: api.newClientId(), conversation_id: props.conversationId, kind, sender_id: me,
    sender_name: null, created_at: new Date().toISOString(), deleted: false, _state: 'sending', ...extra
  }
}

async function deliver(m, payload) {
  m._state = 'sending'
  try {
    const saved = await api.sendMessage(props.conversationId, { ...(await payload()), client_id: m.client_id })
    const i = messages.value.findIndex((x) => x.client_id === m.client_id)
    if (i >= 0) {
      if (m._localUrl) URL.revokeObjectURL(m._localUrl)
      messages.value.splice(i, 1, saved)
    }
    // Pengirim tidak menerima sinyal pesannya sendiri: segarkan pratinjau daftar.
    void refreshConversations()
    void read()
  } catch (e) {
    const target = messages.value.find((x) => x.client_id === m.client_id)
    if (target) target._state = 'failed'
    toast.show(e?.message || t('chat.failed'), 'error')
  }
}

async function sendText() {
  const body = draft.value.trim()
  if (!body || !detail.value) return
  draft.value = ''
  grow()
  const m = pending('text', { body })
  messages.value.push(m)
  await scrollToEnd()
  await deliver(messages.value[messages.value.length - 1], async () => ({ kind: 'text', body }))
}

const files = new Map() // client_id → File (untuk kirim ulang foto)
function photoPayload(file, caption) {
  return async () => {
    let up
    try { up = await api.uploadMedia(file) } catch (e) { throw new Error(e?.message || t('chat.uploadFailed')) }
    return { kind: 'image', media_path: up.path, media_mime: up.mime, media_bytes: up.bytes, ...(caption ? { body: caption } : {}) }
  }
}

async function onPhoto(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  if (!IMAGE_TYPES.includes(file.type)) { toast.show(t('chat.photoType'), 'error'); return }
  if (file.size > IMAGE_MAX) { toast.show(t('chat.photoTooBig'), 'error'); return }
  const caption = draft.value.trim()
  draft.value = ''
  const m = pending('image', { body: caption || null, media: { mime: file.type }, _localUrl: URL.createObjectURL(file) })
  files.set(m.client_id, file)
  messages.value.push(m)
  await scrollToEnd()
  await deliver(messages.value[messages.value.length - 1], photoPayload(file, caption))
}

function retry(m) {
  if (m.kind === 'image') {
    const file = files.get(m.client_id)
    if (file) void deliver(m, photoPayload(file, m.body || ''))
  } else {
    void deliver(m, async () => ({ kind: 'text', body: m.body }))
  }
}

function grow() {
  const el = input.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, 160)}px`
}

// ---------------------------------------------------------------- hapus

function askDelete(m) { deleteError.value = ''; toDelete.value = m }
async function doDelete() {
  const m = toDelete.value
  if (!m) return
  deleting.value = true
  try {
    await api.deleteMessage(m.id)
    Object.assign(m, { deleted: true, body: null, media: null, location: null })
    toDelete.value = null
  } catch (e) {
    deleteError.value = e?.message || t('chat.deleteFailed')
  } finally {
    deleting.value = false
  }
}

watch(() => props.conversationId, () => { detail.value = null; messages.value = []; void load() }, { immediate: true })
defineExpose({ focus: () => input.value?.focus() })
</script>

<style scoped>
.cr { display: flex; flex-direction: column; min-height: 0; min-width: 0; background: var(--bg); }
.cr__head { height: 60px; flex: none; display: flex; align-items: center; gap: 10px; padding: 0 16px; background: var(--surface); border-bottom: 1px solid var(--border); }
.cr__head-text { flex: 1; min-width: 0; display: grid; }
.cr__head-text strong { font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cr__head-text span { font-size: 12.5px; color: var(--text-muted); }
.cr__head-text b.k-task { color: var(--brand-strong); }
.cr__head-text b.k-announcement { color: var(--info); }
.cr__icon { flex: none; width: 38px; height: 38px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text); font-size: 16px; cursor: pointer; }
.cr__icon:disabled { opacity: .5; cursor: default; }
@media (min-width: 921px) { .cr__back { display: none; } }
.cr__offline { margin: 0; padding: 6px 16px; font-size: 12.5px; background: var(--warning-soft); color: var(--text); }
.cr__msgs { flex: 1; overflow: auto; padding: 16px 20px; display: flex; flex-direction: column; gap: 4px; }
.cr__state { margin: auto; text-align: center; color: var(--text-muted); font-size: 13.5px; }
.cr__older { text-align: center; padding-bottom: 8px; }
.cr__link { border: 0; background: none; padding: 0; color: var(--brand-strong); font-weight: 700; cursor: pointer; font: inherit; font-weight: 700; }
.cr__day { text-align: center; margin: 12px 0 6px; }
.cr__day span { font-size: 11.5px; font-weight: 700; color: var(--text-muted); background: var(--surface); border: 1px solid var(--border); padding: 3px 10px; border-radius: 99px; }
.cr__system { align-self: center; max-width: 80%; text-align: center; font-size: 12.5px; color: var(--text-muted); background: var(--surface-muted); padding: 6px 12px; border-radius: 10px; margin: 6px 0; }
.cr__m { display: flex; align-items: center; gap: 6px; max-width: 72%; margin-top: 8px; }
.cr__m.is-cont { margin-top: 0; }
.cr__m.is-mine { align-self: flex-end; flex-direction: row-reverse; }
.cr__bubble { display: grid; gap: 4px; padding: 8px 12px; border-radius: 14px; background: var(--surface); border: 1px solid var(--border); color: var(--text); min-width: 0; }
.is-mine .cr__bubble { background: var(--brand-soft); border-color: transparent; }
.cr__bubble.is-failed { border-color: var(--danger); }
.cr__who { font-size: 12px; font-weight: 700; color: var(--brand-strong); }
.cr__body { white-space: pre-wrap; word-break: break-word; font-size: 14px; line-height: 1.45; }
.cr__deleted { color: var(--text-muted); font-size: 13px; }
.cr__tag { font-size: 12px; color: var(--text-muted); }
.cr__loc { color: var(--info); font-weight: 600; font-size: 13.5px; }
.cr__meta { justify-self: end; font-size: 11px; color: var(--text-muted); }
.cr__more { visibility: hidden; border: 0; background: none; cursor: pointer; font-size: 14px; padding: 4px; border-radius: 6px; }
.cr__m:hover .cr__more, .cr__more:focus-visible { visibility: visible; }
.cr__label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; }
.cr__reason { width: 100%; resize: vertical; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text); font: inherit; font-size: 14px; }
.cr__error { color: var(--danger); font-size: 13px; margin: 6px 0 0; }
.cr__composer { flex: none; border-top: 1px solid var(--border); background: var(--surface); padding: 10px 14px; }
.cr__readonly { margin: 0; text-align: center; font-size: 13px; color: var(--text-muted); padding: 8px; }
.cr__form { display: flex; align-items: flex-end; gap: 8px; }
.cr__form textarea { flex: 1; resize: none; min-height: 40px; max-height: 160px; padding: 9px 12px; border-radius: 12px; border: 1px solid var(--border); background: var(--surface); color: var(--text); font: inherit; font-size: 14px; line-height: 1.4; }
.cr__send { height: 40px; padding: 0 16px; border: 0; border-radius: 12px; background: var(--brand-strong); color: var(--on-brand-strong); font-weight: 700; cursor: pointer; }
.cr__send:disabled { opacity: .5; cursor: default; }
.cr__icon:focus-visible, .cr__send:focus-visible, .cr__form textarea:focus-visible, .cr__link:focus-visible { outline: 2px solid var(--focus-ring, var(--brand)); outline-offset: 2px; }
</style>
