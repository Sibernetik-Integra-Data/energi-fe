// State chat bersama untuk layar Chat penuh dan (tahap berikut) panel samping.
// Realtime: Centrifugo kanal user:inbox#<sub>; sinyal hanya memicu muat ulang lewat REST.
import { computed, reactive } from 'vue'
import { Centrifuge } from 'centrifuge'
import * as api from './api'
import { getTokenClaims } from '../../auth/keycloak'
import { refreshUnread } from '../shared/notification/model'

export const chat = reactive({
  conversations: [],
  loaded: false,
  loading: false,
  error: null,
  connected: false,
  // Naik setiap kali laporan pesan dibuat/ditangani; panel konteks memuat ulang kartu moderasi.
  reportsRev: 0
})

export const totalUnread = computed(() =>
  chat.conversations.reduce((n, c) => n + (c.muted ? 0 : Number(c.unread) || 0), 0))

export const myUserId = () => getTokenClaims()?.sub || ''

const listeners = new Set()
/** Dengar sinyal realtime (mis. ruang percakapan yang sedang dibuka). Mengembalikan fungsi lepas. */
export function onChatEvent(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

let refreshTimer = null
export async function refreshConversations() {
  chat.loading = !chat.loaded
  try {
    chat.conversations = await api.listConversations()
    chat.error = null
    chat.loaded = true
  } catch (e) {
    chat.error = e
  } finally {
    chat.loading = false
  }
}

// Banyak sinyal berdekatan (mis. beberapa pesan) → satu kali muat ulang daftar.
function scheduleRefresh() {
  clearTimeout(refreshTimer)
  refreshTimer = setTimeout(refreshConversations, 300)
}

/** Kurangi angka belum dibaca lokal setelah percakapan dibuka (server sudah ditandai). */
export function clearUnread(id) {
  const c = chat.conversations.find((x) => x.id === Number(id))
  if (c) c.unread = 0
}

let client = null
let started = false

/** Mulai sekali per sesi peramban; aman dipanggil dari banyak komponen. */
export async function startChat() {
  if (started) return
  started = true
  void refreshConversations()
  try {
    const first = await api.realtimeToken()
    if (!first?.ws_url || !first?.token) return
    client = new Centrifuge(first.ws_url, {
      token: first.token,
      getToken: async () => (await api.realtimeToken()).token,
      name: 'energi-fe'
    })
    client.on('connected', () => { chat.connected = true })
    client.on('disconnected', () => { chat.connected = false })
    const sub = client.newSubscription(first.channel)
    let everSubscribed = false
    sub.on('publication', (ctx) => dispatch(ctx.data))
    sub.on('subscribed', (ctx) => {
      // Pulih dari putus sambungan tanpa riwayat lengkap → muat ulang semuanya.
      if (everSubscribed && !(ctx.wasRecovering && ctx.recovered)) dispatch({ type: 'resync' })
      everSubscribed = true
    })
    sub.subscribe()
    client.connect()
  } catch (e) {
    console.warn('[chat] realtime tidak tersambung', e)
  }
}

export function stopChat() {
  client?.disconnect()
  client = null
  started = false
  chat.conversations = []
  chat.loaded = false
}

function dispatch(data) {
  if (!data || typeof data !== 'object') return
  if (data.type === 'notification') {
    void refreshUnread()
  } else {
    scheduleRefresh()
  }
  for (const fn of listeners) {
    try { fn(data) } catch (e) { console.warn('[chat] listener', e) }
  }
}

// ---------------------------------------------------------------- panel samping (W03)

export const drawer = reactive({ open: false, conversationId: null })

/** Buka panel; tanpa id = daftar percakapan. */
export function openDrawer(conversationId = null) {
  drawer.conversationId = conversationId ? Number(conversationId) : null
  drawer.open = true
  void startChat()
}

export function closeDrawer() { drawer.open = false }

/**
 * Buka utas penugasan sebuah rencana (dibuat server bila belum ada). Melempar galat server
 * apa adanya (mis. 403 bila pengguna bukan anggota penugasan).
 */
export async function openTaskChat(planId) {
  const d = await api.openTaskConversation(planId)
  openDrawer(d.id)
  scheduleRefresh()
  return d
}
