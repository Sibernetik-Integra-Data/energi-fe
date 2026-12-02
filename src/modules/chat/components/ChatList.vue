<template>
  <section class="cl" :aria-label="t('chat.listLabel')">
    <div class="cl__seg" role="group" :aria-label="t('chat.listLabel')">
      <button v-for="tb in TABS" :key="tb" type="button" :aria-pressed="tab === tb" @click="tab = tb">
        {{ t(`chat.tabs.${tb}`) }}
      </button>
    </div>
    <div class="cl__search">
      <input v-model.trim="query" type="search" :placeholder="t('chat.search')" :aria-label="t('chat.search')" />
      <button type="button" class="cl__new" :aria-label="t('chat.new.title')" :title="t('chat.new.title')" @click="emit('new')">＋</button>
    </div>

    <RouterLink v-if="moderator && !hideModeration" to="/chat/moderasi" class="cl__mod">🛡️ {{ t('chat.mod.title') }}</RouterLink>

    <div class="cl__items">
      <p v-if="chat.loading && !chat.loaded" class="cl__state">{{ t('chat.loading') }}</p>
      <div v-else-if="chat.error && !chat.conversations.length" class="cl__state">
        <p>{{ t('chat.error') }}</p>
        <button type="button" class="cl__link" @click="refreshConversations">{{ t('chat.retry') }}</button>
      </div>
      <p v-else-if="!shown.length" class="cl__state">{{ chat.conversations.length ? t('chat.emptyFilter') : t('chat.empty') }}</p>

      <button v-for="c in shown" :key="c.id" type="button" class="cl__row"
        :class="{ 'is-on': c.id === activeId, 'is-unread': c.unread > 0 }"
        :aria-current="c.id === activeId ? 'true' : undefined" @click="emit('select', c.id)">
        <span class="cl__av" :class="`k-${c.kind}`" aria-hidden="true">{{ initials(c) }}</span>
        <span class="cl__text">
          <span class="cl__top">
            <span class="cl__kind" :class="`k-${c.kind}`">{{ t(`chat.kind.${c.kind}`) }}</span>
            <time v-if="c.last_message_at" :datetime="c.last_message_at">{{ listTime(c.last_message_at) }}</time>
          </span>
          <span class="cl__title">
            <span v-if="c.pinned" :title="t('chat.pinned')" aria-hidden="true">📌 </span>{{ c.title }}
          </span>
          <span class="cl__bottom">
            <span class="cl__preview">{{ preview(c) }}</span>
            <span v-if="c.unread > 0" class="cl__badge" :class="{ 'is-muted': c.muted }"
              :aria-label="t('chat.unread', { n: c.unread })">{{ c.unread > 99 ? '99+' : c.unread }}</span>
          </span>
        </span>
      </button>
    </div>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { chat, refreshConversations } from '../store'
import { listTime, initialsOf } from '../format'
import { canModerate } from '../roles'

defineProps({
  activeId: { type: Number, default: null },
  // Panel samping: moderasi dibuka di layar penuh saja.
  hideModeration: { type: Boolean, default: false }
})
const moderator = canModerate()
const emit = defineEmits(['select', 'new'])
const { t } = useI18n()

const TABS = ['all', 'task', 'people', 'announcement']
const tab = ref('all')
const query = ref('')

const shown = computed(() => {
  const q = query.value.toLowerCase()
  return chat.conversations.filter((c) => {
    if (tab.value === 'task' && c.kind !== 'task') return false
    if (tab.value === 'people' && c.kind !== 'direct' && c.kind !== 'group') return false
    if (tab.value === 'announcement' && c.kind !== 'announcement') return false
    return !q || String(c.title || '').toLowerCase().includes(q)
  })
})

const initials = (c) => (c.kind === 'task' ? '📋' : c.kind === 'announcement' ? '📣' : initialsOf(c.title))

function preview(c) {
  const m = c.last_message
  if (!m) return ''
  const who = m.sender_name ? `${m.sender_name}: ` : ''
  return `${who}${m.preview || ''}`
}
</script>

<style scoped>
.cl { display: flex; flex-direction: column; min-height: 0; background: var(--surface); }
.cl__seg { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; padding: 4px; margin: 12px; border-radius: 12px; background: var(--surface-muted); border: 1px solid var(--border); }
.cl__seg button { border: 0; background: transparent; height: 32px; border-radius: 9px; font-weight: 600; font-size: 12.5px; color: var(--text-muted); cursor: pointer; }
.cl__seg button[aria-pressed="true"] { background: var(--surface); color: var(--text); box-shadow: 0 1px 3px rgba(0,0,0,.12); }
.cl__search { padding: 0 12px 10px; display: flex; gap: 8px; }
.cl__new { flex: none; width: 38px; height: 38px; border-radius: 10px; border: 0; background: var(--brand-strong); color: var(--on-brand-strong); font-size: 18px; font-weight: 700; cursor: pointer; }
.cl__new:focus-visible { outline: 2px solid var(--focus-ring, var(--brand)); outline-offset: 2px; }
.cl__search input { flex: 1; min-width: 0; width: 100%; height: 38px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text); padding: 0 12px; font: inherit; font-size: 13.5px; }
.cl__mod { display: block; margin: 0 12px 10px; padding: 8px 12px; border-radius: 10px; border: 1px dashed var(--border); color: var(--text); font-size: 13px; font-weight: 600; text-decoration: none; }
.cl__mod:hover, .cl__mod.router-link-active { border-color: var(--brand); color: var(--brand-strong); }
.cl__mod:focus-visible { outline: 2px solid var(--focus-ring, var(--brand)); outline-offset: 2px; }
.cl__items { flex: 1; overflow: auto; padding: 0 8px 16px; }
.cl__state { padding: 24px 12px; text-align: center; color: var(--text-muted); font-size: 13.5px; }
.cl__link { border: 0; background: none; color: var(--brand-strong); font-weight: 700; cursor: pointer; }
.cl__row { width: 100%; display: flex; gap: 10px; align-items: flex-start; text-align: left; padding: 10px; border: 0; border-radius: 12px; background: transparent; color: var(--text); cursor: pointer; }
.cl__row:hover { background: var(--surface-muted); }
.cl__row.is-on { background: var(--brand-soft); }
.cl__row:focus-visible, .cl__seg button:focus-visible { outline: 2px solid var(--focus-ring, var(--brand)); outline-offset: 2px; }
.cl__av { flex: none; width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; font-weight: 800; font-size: 13px; background: var(--surface-muted); color: var(--text); }
.cl__av.k-task { background: var(--warning-soft); }
.cl__av.k-announcement { background: var(--info-soft); }
.cl__av.k-group { background: var(--success-soft); }
.cl__text { flex: 1; min-width: 0; display: grid; gap: 2px; }
.cl__top, .cl__bottom { display: flex; align-items: center; gap: 8px; justify-content: space-between; }
.cl__kind { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: var(--text-soft); }
.cl__kind.k-task { color: var(--brand-strong); }
.cl__kind.k-announcement { color: var(--info); }
.cl__top time { font-size: 11.5px; color: var(--text-muted); }
.cl__title { font-weight: 600; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cl__preview { flex: 1; min-width: 0; font-size: 12.5px; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.is-unread .cl__title, .is-unread .cl__preview { font-weight: 700; color: var(--text); }
.cl__badge { flex: none; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 99px; background: var(--brand); color: #1a1205; font-size: 11px; font-weight: 800; display: grid; place-items: center; }
.cl__badge.is-muted { background: var(--surface-muted); color: var(--text-muted); }
</style>
