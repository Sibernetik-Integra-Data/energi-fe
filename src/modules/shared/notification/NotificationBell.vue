<template>
  <div ref="rootRef" class="nb" :class="{ 'is-open': open }">
    <button type="button" class="nb__btn" :aria-label="btnLabel" :title="btnLabel"
      aria-haspopup="dialog" :aria-expanded="open" @click="toggle">
      <span class="nb__icon" :class="{ 'is-ringing': ringing }" @animationend="ringing = false">
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M10.27 21a2 2 0 0 0 3.46 0M3.26 15.33A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.67C19.41 13.96 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.41 5.96-2.74 7.33" />
        </svg>
      </span>
      <span v-if="unreadCount > 0" :key="unreadCount" class="nb__badge" aria-hidden="true">{{ unreadCount > 99 ? '99+' : unreadCount }}</span>
    </button>

    <div v-if="open" class="nb__panel" role="dialog" :aria-label="t('notification.title')" @keydown.esc.stop="close">
      <div class="nb__head">
        <strong>{{ t('notification.title') }}</strong>
        <button v-if="hasUnread" type="button" class="nb__link" @click="readAll">{{ t('notification.readAll') }}</button>
      </div>

      <div class="nb__body" @scroll.passive="onScroll">
        <p v-if="loading && !items.length" class="nb__state">{{ t('notification.loading') }}</p>
        <div v-else-if="error && !items.length" class="nb__state">
          <p>{{ t('notification.error') }}</p>
          <button type="button" class="nb__link" @click="reload">{{ t('notification.retry') }}</button>
        </div>
        <div v-else-if="!items.length" class="nb__empty">
          <span class="nb__empty-icon"><BaseIcon name="notifications" :size="26" /></span>
          <strong>{{ t('notification.emptyTitle') }}</strong>
          <p>{{ t('notification.emptyBody') }}</p>
        </div>

        <template v-for="g in groups" :key="g.label">
          <p class="nb__group">{{ g.label }}</p>
          <button v-for="n in g.items" :key="n.id" type="button" class="nb__item"
            :class="[{ 'is-unread': !n.is_read }, `k-${tone(n.kind)}`]" @click="openItem(n)">
            <span class="nb__dot-icon"><BaseIcon :name="iconOf(n.kind)" :size="18" /></span>
            <span class="nb__text">
              <span class="nb__row">
                <strong>{{ kindTitle(n) }}</strong>
                <time :datetime="n.created_at">{{ clock(n.created_at) }}</time>
              </span>
              <span class="nb__detail">{{ detail(n) }}</span>
              <span v-if="n.note" class="nb__note">“{{ n.note }}”</span>
            </span>
            <span v-if="!n.is_read" class="nb__unread" :aria-label="t('notification.unread')"></span>
          </button>
        </template>

        <p v-if="loadingMore" class="nb__state">{{ t('notification.loading') }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import BaseIcon from '../icon'
import { loadNotifications, markRead, refreshUnread, targetPath, unreadCount } from './model'

const POLL_MS = 60_000
const KINDS = ['labor_assigned', 'labor_accepted', 'labor_rejected', 'labor_reported', 'report_approved',
  'report_returned', 'extension_requested', 'extension_decided']

const { t, locale } = useI18n()
const router = useRouter()
const rootRef = ref(null)
const open = ref(false)
// Lonceng berdering sekali tiap kali jumlah belum dibaca bertambah.
const ringing = ref(false)
watch(unreadCount, (n, prev) => { if (n > (prev || 0)) ringing.value = true })
const items = ref([])
const next = ref(null)
const loading = ref(false)
const loadingMore = ref(false)
const error = ref(false)
let timer = null

const hasUnread = computed(() => unreadCount.value > 0 || items.value.some((n) => !n.is_read))
const btnLabel = computed(() => unreadCount.value > 0
  ? t('notification.buttonUnread', { n: unreadCount.value })
  : t('notification.title'))

// Judul dari Data Master Jenis Notifikasi bila ada; teks bawaan sebagai cadangan.
const kindTitle = (n) => (locale.value === 'en' ? n.title_en : n.title_id) ||
  t(`notification.kind.${KINDS.includes(n.kind) ? n.kind : 'other'}`)
const tone = (k) => ({
  labor_assigned: 'orange', labor_accepted: 'green', report_approved: 'green', labor_reported: 'blue',
  labor_rejected: 'red', report_returned: 'red', extension_requested: 'purple', extension_decided: 'purple'
})[k] || 'gray'
const iconOf = (k) => ({
  labor_assigned: 'plus', labor_accepted: 'list-check', report_approved: 'list-check', labor_reported: 'edit',
  labor_rejected: 'x', report_returned: 'x', extension_requested: 'calendar', extension_decided: 'calendar'
})[k] || 'notifications'

const intl = computed(() => (locale.value === 'en' ? 'en-GB' : 'id-ID'))
const clock = (iso) => new Date(iso).toLocaleTimeString(intl.value, { hour: '2-digit', minute: '2-digit' })
const shortDate = (ymd) => new Date(`${ymd}T00:00:00`).toLocaleDateString(intl.value, { day: 'numeric', month: 'short' })

function detail(n) {
  const parts = [n.job || t('notification.job')]
  if (Array.isArray(n.blocks) && n.blocks.length) parts.push(n.blocks.join(', '))
  if (n.requested_end_date) parts.push(t('notification.until', { date: shortDate(n.requested_end_date) }))
  else if (n.point_date) parts.push(shortDate(n.point_date))
  return parts.join(' · ')
}

const groups = computed(() => {
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const out = []
  for (const n of items.value) {
    const d = new Date(n.created_at); d.setHours(0, 0, 0, 0)
    const diff = Math.round((today - d) / 86_400_000)
    const label = diff === 0 ? t('notification.today') : diff === 1 ? t('notification.yesterday')
      : d.toLocaleDateString(intl.value, { day: 'numeric', month: 'long', year: 'numeric' })
    const last = out[out.length - 1]
    if (last && last.label === label) last.items.push(n)
    else out.push({ label, items: [n] })
  }
  return out
})

async function reload() {
  loading.value = true
  error.value = false
  try {
    const page = await loadNotifications()
    items.value = page.items
    next.value = page.next
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

async function loadMore() {
  if (!next.value || loadingMore.value) return
  loadingMore.value = true
  try {
    const page = await loadNotifications({ before: next.value })
    items.value = [...items.value, ...page.items]
    next.value = page.next
  } catch {
    // tombol tidak ada; gulir lagi untuk mencoba ulang
  } finally {
    loadingMore.value = false
  }
}

function onScroll(e) {
  const el = e.target
  if (el.scrollHeight - el.scrollTop - el.clientHeight < 120) void loadMore()
}

function toggle() {
  open.value = !open.value
  if (open.value) {
    void reload()
    void refreshUnread()
  }
}
function close() { open.value = false }

async function readAll() {
  items.value = items.value.map((n) => ({ ...n, is_read: true }))
  try { await markRead() } catch { void reload() }
}

async function openItem(n) {
  if (!n.is_read) {
    n.is_read = true
    markRead([n.id]).catch(() => {})
  }
  close()
  await router.push(targetPath(n)).catch(() => {})
}

function onDocClick(e) {
  if (open.value && rootRef.value && !rootRef.value.contains(e.target)) close()
}
function onKey(e) { if (e.key === 'Escape') close() }
function onVisible() { if (document.visibilityState === 'visible') void refreshUnread() }

onMounted(() => {
  void refreshUnread()
  timer = setInterval(() => { if (document.visibilityState === 'visible') void refreshUnread() }, POLL_MS)
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onKey)
  document.addEventListener('visibilitychange', onVisible)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onKey)
  document.removeEventListener('visibilitychange', onVisible)
})
</script>

<style scoped>
.nb { position: relative; }
.nb__btn {
  position: relative; width: 34px; height: 34px; border: 1px solid var(--border); border-radius: 12px;
  background: var(--surface); display: inline-grid; place-items: center; color: var(--text-muted); cursor: pointer;
}
.nb__btn:hover, .nb.is-open .nb__btn, .nb__btn:focus-visible { color: var(--brand); border-color: var(--brand); outline: none; }
.nb__icon { width: 19px; height: 19px; display: inline-grid; place-items: center; transform-origin: 50% 2px; }
.nb__btn { transition: color 150ms ease, border-color 150ms ease, transform 150ms ease, box-shadow 150ms ease; }
.nb__btn:hover { transform: translateY(-1px); box-shadow: 0 4px 12px color-mix(in srgb, var(--brand) 18%, transparent); }
.nb__btn:active { transform: translateY(0) scale(0.95); }
.nb__btn:hover .nb__icon, .nb__icon.is-ringing { animation: nb-ring 900ms cubic-bezier(.36, .07, .19, .97); }
@keyframes nb-ring {
  0% { transform: rotate(0); } 15% { transform: rotate(16deg); } 30% { transform: rotate(-14deg); }
  45% { transform: rotate(10deg); } 60% { transform: rotate(-7deg); } 75% { transform: rotate(4deg); } 100% { transform: rotate(0); }
}
@keyframes nb-pop { 0% { transform: scale(0); } 100% { transform: scale(1); } }
@keyframes nb-pulse { 0% { transform: scale(1); opacity: .55; } 80%, 100% { transform: scale(1.9); opacity: 0; } }
.nb__badge {
  position: absolute; top: -6px; right: -6px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px;
  background: #b91c1c; color: #fff; font-size: 11px; font-weight: 700; line-height: 18px; text-align: center;
  box-shadow: 0 0 0 2px var(--surface);
  animation: nb-pop 420ms cubic-bezier(.34, 1.56, .64, 1);
}
.nb__badge::after {
  content: ''; position: absolute; inset: 0; border-radius: inherit; background: #b91c1c;
  animation: nb-pulse 2s ease-out infinite; z-index: -1;
}
@media (prefers-reduced-motion: reduce) {
  .nb__btn, .nb__btn:hover .nb__icon, .nb__icon.is-ringing, .nb__badge, .nb__badge::after { animation: none; transition: none; }
}
.nb__panel {
  position: absolute; top: calc(100% + 10px); right: -8px; width: min(380px, calc(100vw - 24px));
  border: 1px solid var(--border); border-radius: 18px; background: var(--surface);
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.14); z-index: 110; overflow: hidden;
}
:global(.theme-dark) .nb__panel { box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45); }
.nb__head {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 14px 16px; border-bottom: 1px solid var(--border);
}
.nb__head strong { font-size: 15px; }
.nb__link { appearance: none; border: 0; background: none; color: var(--brand); font-weight: 700; font-size: 13px; cursor: pointer; padding: 4px 0; }
.nb__link:hover { text-decoration: underline; }
.nb__body { max-height: min(520px, 70vh); overflow-y: auto; padding: 6px 10px 12px; }
.nb__state { margin: 0; padding: 24px 8px; text-align: center; color: var(--text-muted); font-size: 13px; }
.nb__state p { margin: 0 0 6px; }
.nb__empty { display: grid; justify-items: center; gap: 6px; padding: 32px 16px; text-align: center; }
.nb__empty-icon {
  width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center;
  background: color-mix(in srgb, var(--brand) 14%, transparent); color: var(--brand); margin-bottom: 4px;
}
.nb__empty strong { font-size: 14px; }
.nb__empty p { margin: 0; font-size: 12px; color: var(--text-muted); line-height: 17px; }
.nb__group { margin: 12px 6px 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--text-soft); }

.nb__item {
  --c: #7a766c;
  appearance: none; width: 100%; display: flex; align-items: flex-start; gap: 12px; text-align: left;
  padding: 11px 12px; margin-bottom: 6px; border: 1px solid var(--border); border-radius: 14px;
  background: var(--surface); color: var(--text); cursor: pointer; font: inherit;
}
.nb__item:hover { background: var(--surface-muted); }
.nb__item:focus-visible { outline: none; border-color: var(--c); box-shadow: 0 0 0 3px color-mix(in srgb, var(--c) 22%, transparent); }
.nb__item.is-unread {
  border-color: color-mix(in srgb, var(--c) 45%, var(--border));
  background: color-mix(in srgb, var(--c) 6%, var(--surface));
}
.k-orange { --c: #e67700; } .k-green { --c: #2e7d4f; } .k-blue { --c: #0f8fb8; }
.k-red { --c: #ba1a1a; } .k-purple { --c: #6b4fa0; } .k-gray { --c: #7a766c; }
:global(.theme-dark) .k-green { --c: #4caf7a; } :global(.theme-dark) .k-red { --c: #ef5350; }
:global(.theme-dark) .k-purple { --c: #a58bd6; } :global(.theme-dark) .k-blue { --c: #4fc3e8; }
.nb__dot-icon {
  flex: none; width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center;
  background: color-mix(in srgb, var(--c) 15%, transparent); color: var(--c);
}
.nb__text { flex: 1; min-width: 0; display: grid; gap: 2px; }
.nb__row { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.nb__row strong { font-size: 13px; line-height: 18px; }
.nb__row time { flex: none; font-size: 11px; color: var(--text-soft); }
.nb__detail { font-size: 12px; line-height: 17px; color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nb__note {
  margin-top: 4px; padding: 6px 8px; border-radius: 8px; background: var(--surface-muted);
  font-size: 12px; line-height: 16px; color: var(--text-muted);
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.nb__unread { flex: none; width: 8px; height: 8px; margin-top: 6px; border-radius: 50%; background: var(--c); }

@media (max-width: 720px) {
  .nb__panel { position: fixed; top: 64px; right: 12px; left: 12px; width: auto; }
}
</style>
