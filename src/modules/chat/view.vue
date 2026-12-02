<template>
  <div class="h-screen flex bg-transparent max-[920px]:flex-col">
    <BaseSidebar :items="navigation" :user="user" />
    <div class="flex-1 min-w-0 flex flex-col overflow-hidden">
      <BaseHeader :eyebrow="t('chat.eyebrow')" :title="t('nav.chat')" :notifications="0" :user="user" :on-logout="logoutFromKeycloak" />
      <main class="chat-page" :class="{ 'has-room': activeId || modMode, 'has-ctx': activeId && showCtx }">
        <ChatList class="chat-page__list" :active-id="activeId" @select="select" @new="newOpen = true" />
        <ChatModeration v-if="modMode" class="chat-page__room" show-back @back="router.push('/chat')" />
        <ChatRoom v-else-if="activeId" :key="activeId" class="chat-page__room" :conversation-id="activeId" show-back
          @back="router.push('/chat')" @loaded="(d) => (detail = d)" @messages="(m) => (messages = m)">
          <template #actions>
            <button type="button" class="chat-page__icon" :aria-pressed="showCtx" :aria-label="t('chat.toggleInfo')"
              :title="t('chat.toggleInfo')" @click="toggleCtx">ⓘ</button>
          </template>
        </ChatRoom>
        <section v-else class="chat-page__empty">
          <div>
            <div class="chat-page__empty-ic" aria-hidden="true">💬</div>
            <h2>{{ t('chat.pick') }}</h2>
            <p>{{ t('chat.pickHint') }}</p>
          </div>
        </section>
        <ChatContext v-if="activeId && showCtx && detail?.id === activeId" class="chat-page__ctx" :detail="detail" :messages="messages" />
      </main>
    </div>
    <NewChatDialog :open="newOpen" @close="newOpen = false" @created="onCreated" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import BaseHeader from '../shared/header'
import BaseSidebar from '../shared/sidebar'
import { logoutFromKeycloak, profileToUser, getAuthenticatedUser } from '../../auth/keycloak'
import { useAppStore } from '../../stores'
import { navigation } from '../shared/navigation'
import ChatList from './components/ChatList.vue'
import ChatRoom from './components/ChatRoom.vue'
import ChatContext from './components/ChatContext.vue'
import NewChatDialog from './components/NewChatDialog.vue'
import ChatModeration from './components/ChatModeration.vue'
import { canModerate } from './roles'
import { startChat } from './store'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const appStore = useAppStore()
const user = computed(() => profileToUser(appStore.profile) || getAuthenticatedUser())
const activeId = computed(() => {
  const id = Number(route.params.id)
  return Number.isInteger(id) && id > 0 ? id : null
})

// Halaman moderasi hanya untuk Owner/Admin; peran lain dialihkan ke daftar.
const modMode = computed(() => route.name === 'ChatModeration' && canModerate())
watch(() => route.name, (n) => { if (n === 'ChatModeration' && !canModerate()) router.replace('/chat') }, { immediate: true })

const CTX_KEY = 'energi.chat.showContext'
// Panel info bawaan: tampil di layar lebar (>=1280px), bisa diubah dan diingat.
const saved = globalThis.localStorage?.getItem(CTX_KEY)
const showCtx = ref(saved === null ? globalThis.innerWidth >= 1280 : saved === '1')
function toggleCtx() {
  showCtx.value = !showCtx.value
  globalThis.localStorage?.setItem(CTX_KEY, showCtx.value ? '1' : '0')
}

const detail = ref(null)
const messages = ref([])
watch(activeId, () => { detail.value = null; messages.value = [] })

const newOpen = ref(false)
function onCreated(id) { newOpen.value = false; select(id) }
function select(id) { router.push(`/chat/${id}`) }
onMounted(startChat)
</script>

<style scoped>
.chat-page { flex: 1; min-height: 0; display: grid; grid-template-columns: 320px minmax(0, 1fr); }
.chat-page.has-ctx { grid-template-columns: 320px minmax(0, 1fr) 340px; }
.chat-page__list { border-right: 1px solid var(--border); }
.chat-page__ctx { min-height: 0; }
.chat-page__icon { flex: none; width: 38px; height: 38px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text); font-size: 16px; cursor: pointer; }
.chat-page__icon[aria-pressed="true"] { border-color: var(--brand); color: var(--brand-strong); }
.chat-page__icon:focus-visible { outline: 2px solid var(--focus-ring, var(--brand)); outline-offset: 2px; }
.chat-page__empty { display: grid; place-items: center; text-align: center; color: var(--text-muted); padding: 24px; }
.chat-page__empty h2 { margin: 8px 0 4px; font-size: 18px; color: var(--text); }
.chat-page__empty p { margin: 0; font-size: 13.5px; }
.chat-page__empty-ic { font-size: 40px; }
/* Layar sedang: panel info menimpa kolom percakapan dari kanan. */
@media (max-width: 1279px) {
  .chat-page.has-ctx { grid-template-columns: 320px minmax(0, 1fr); position: relative; }
  .chat-page__ctx { position: absolute; top: 60px; right: 0; bottom: 0; width: min(340px, 100%); z-index: 5; box-shadow: -12px 0 30px rgba(15, 23, 42, .12); }
}
/* Layar sempit: satu kolom; daftar atau percakapan. */
@media (max-width: 920px) {
  .chat-page, .chat-page.has-ctx { grid-template-columns: 1fr; }
  .chat-page.has-room .chat-page__list, .chat-page:not(.has-room) .chat-page__empty { display: none; }
  .chat-page__list { border-right: 0; }
}
</style>
