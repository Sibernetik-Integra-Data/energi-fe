<template>
  <button type="button" class="chb" :class="{ 'is-active': drawer.open || onChatPage }" :aria-label="label" :title="label"
    :aria-expanded="drawer.open" aria-haspopup="dialog" @click="toggle">
    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"
      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
    </svg>
    <span v-if="totalUnread > 0" :key="totalUnread" class="chb__badge" aria-hidden="true">{{ totalUnread > 99 ? '99+' : totalUnread }}</span>
  </button>
  <!-- Panel samping chat (W03); header ada di semua halaman, jadi dipasang di sini. -->
  <ChatDrawer v-if="!onChatPage" />
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { closeDrawer, drawer, openDrawer, startChat, totalUnread } from '../../chat/store'
import ChatDrawer from '../../chat/components/ChatDrawer.vue'

const { t } = useI18n()
const route = useRoute()
const onChatPage = computed(() => route.path.startsWith('/chat'))
const label = computed(() => (totalUnread.value > 0 ? t('chat.openUnread', { n: totalUnread.value }) : t('chat.open')))

function toggle() {
  if (onChatPage.value) return
  if (drawer.open) closeDrawer()
  else openDrawer(drawer.conversationId)
}
// Satu sambungan realtime per tab.
onMounted(startChat)
</script>

<style scoped>
.chb { position: relative; display: inline-grid; place-items: center; width: 34px; height: 34px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); color: var(--text-muted); cursor: pointer; transition: color 150ms ease, transform 150ms ease, box-shadow 150ms ease; }
.chb:hover { transform: translateY(-1px); box-shadow: 0 4px 12px color-mix(in srgb, var(--brand) 18%, transparent); color: var(--text); }
.chb.is-active { color: var(--brand-strong); border-color: var(--brand); }
.chb:focus-visible { outline: 2px solid var(--focus-ring, var(--brand)); outline-offset: 2px; }
.chb__badge { position: absolute; top: -6px; right: -6px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 99px; background: var(--danger); color: #fff; font-size: 10.5px; font-weight: 800; display: grid; place-items: center; }
</style>
