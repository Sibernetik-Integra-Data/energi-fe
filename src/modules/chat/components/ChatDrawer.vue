<template>
  <Teleport to="body">
    <Transition name="cdw">
      <aside v-if="drawer.open" ref="panel" class="cdw" :aria-label="t('chat.drawerLabel')" tabindex="-1"
        @keydown.esc.stop="onEsc">
        <ChatRoom v-if="drawer.conversationId" :key="drawer.conversationId" class="cdw__room"
          :conversation-id="drawer.conversationId" show-back always-back @back="drawer.conversationId = null">
          <template #actions>
            <button type="button" class="cdw__icon" :aria-label="t('chat.fullScreen')" :title="t('chat.fullScreen')"
              @click="goFull">⤢</button>
            <button type="button" class="cdw__icon" :aria-label="t('chat.closePanel')" :title="t('chat.closePanel')"
              @click="closeDrawer">✕</button>
          </template>
        </ChatRoom>
        <template v-else>
          <header class="cdw__head">
            <strong>{{ t('nav.chat') }}</strong>
            <button type="button" class="cdw__icon" :aria-label="t('chat.fullScreen')" :title="t('chat.fullScreen')"
              @click="goFull">⤢</button>
            <button type="button" class="cdw__icon" :aria-label="t('chat.closePanel')" :title="t('chat.closePanel')"
              @click="closeDrawer">✕</button>
          </header>
          <ChatList class="cdw__list" :active-id="null" hide-moderation @select="(id) => (drawer.conversationId = id)" @new="newOpen = true" />
        </template>
      </aside>
    </Transition>
    <NewChatDialog :open="newOpen" @close="newOpen = false" @created="(id) => { newOpen = false; drawer.conversationId = id }" />
  </Teleport>
</template>

<script setup>
import { nextTick, watch, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import ChatList from './ChatList.vue'
import ChatRoom from './ChatRoom.vue'
import NewChatDialog from './NewChatDialog.vue'
import { closeDrawer, drawer } from '../store'

const { t } = useI18n()
const router = useRouter()
const route = useRoute()
const panel = ref(null)
const newOpen = ref(false)

// Esc: dari percakapan kembali ke daftar, dari daftar menutup panel.
function onEsc() {
  if (drawer.conversationId) drawer.conversationId = null
  else closeDrawer()
}

function goFull() {
  const id = drawer.conversationId
  closeDrawer()
  router.push(id ? `/chat/${id}` : '/chat')
}

// Pindah halaman tidak menutup panel, kecuali ke layar Chat penuh.
watch(() => route.path, (p) => { if (p.startsWith('/chat')) closeDrawer() })
watch(() => drawer.open, async (v) => { if (v) { await nextTick(); panel.value?.focus() } })
</script>

<style scoped>
.cdw { position: fixed; top: 0; right: 0; bottom: 0; width: 420px; max-width: 100vw; z-index: 60; display: flex; flex-direction: column;
  background: var(--surface); border-left: 1px solid var(--border); box-shadow: -18px 0 40px rgba(15, 23, 42, .14); outline: none; }
.cdw__head { height: 60px; flex: none; display: flex; align-items: center; gap: 8px; padding: 0 12px 0 16px; border-bottom: 1px solid var(--border); }
.cdw__head strong { flex: 1; font-size: 15px; }
.cdw__list, .cdw__room { flex: 1; min-height: 0; }
.cdw__icon { flex: none; width: 36px; height: 36px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text); font-size: 15px; cursor: pointer; }
.cdw__icon:hover { background: var(--surface-muted); }
.cdw__icon:focus-visible { outline: 2px solid var(--focus-ring, var(--brand)); outline-offset: 2px; }
.cdw-enter-active, .cdw-leave-active { transition: transform .22s ease; }
.cdw-enter-from, .cdw-leave-to { transform: translateX(100%); }
@media (prefers-reduced-motion: reduce) { .cdw-enter-active, .cdw-leave-active { transition: none; } }
</style>
