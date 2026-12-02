<template>
  <div class="h-screen flex bg-transparent max-[920px]:flex-col">
    <BaseSidebar :items="navigation" :user="user" />
    <div class="flex-1 min-w-0 flex flex-col overflow-hidden">
      <BaseHeader :eyebrow="t('chat.eyebrow')" :title="t('nav.chat')" :notifications="0" :user="user" :on-logout="logoutFromKeycloak" />
      <main class="chat-page" :class="{ 'has-room': activeId }">
        <ChatList class="chat-page__list" :active-id="activeId" @select="select" />
        <ChatRoom v-if="activeId" :key="activeId" class="chat-page__room" :conversation-id="activeId" show-back
          @back="router.push('/chat')" />
        <section v-else class="chat-page__empty">
          <div>
            <div class="chat-page__empty-ic" aria-hidden="true">💬</div>
            <h2>{{ t('chat.pick') }}</h2>
            <p>{{ t('chat.pickHint') }}</p>
          </div>
        </section>
      </main>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import BaseHeader from '../shared/header'
import BaseSidebar from '../shared/sidebar'
import { logoutFromKeycloak, profileToUser, getAuthenticatedUser } from '../../auth/keycloak'
import { useAppStore } from '../../stores'
import { navigation } from '../shared/navigation'
import ChatList from './components/ChatList.vue'
import ChatRoom from './components/ChatRoom.vue'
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

function select(id) { router.push(`/chat/${id}`) }
onMounted(startChat)
</script>

<style scoped>
.chat-page { flex: 1; min-height: 0; display: grid; grid-template-columns: 320px minmax(0, 1fr); }
.chat-page__list { border-right: 1px solid var(--border); }
.chat-page__empty { display: grid; place-items: center; text-align: center; color: var(--text-muted); padding: 24px; }
.chat-page__empty h2 { margin: 8px 0 4px; font-size: 18px; color: var(--text); }
.chat-page__empty p { margin: 0; font-size: 13.5px; }
.chat-page__empty-ic { font-size: 40px; }
/* Layar sempit: satu kolom; daftar atau percakapan. */
@media (max-width: 920px) {
  .chat-page { grid-template-columns: 1fr; }
  .chat-page.has-room .chat-page__list, .chat-page:not(.has-room) .chat-page__empty { display: none; }
  .chat-page__list { border-right: 0; }
}
</style>
