<template>
  <button type="button" :class="buttonClass" :disabled="busy" :title="t('chat.taskThread')"
    :aria-label="t('chat.taskThreadFor', { name: label })" @click.stop="open">
    <svg viewBox="0 0 24 24" aria-hidden="true" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"
      stroke-linecap="round" stroke-linejoin="round"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" /></svg>
    <slot />
  </button>
</template>

<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { openTaskChatForItem } from '../taskChat'
import { openTaskChat } from '../store'
import { useToast } from '../../../utils/toast'

// Salah satu: planId (sudah diketahui, mis. di Detail Penugasan) atau item baris tabel.
const props = defineProps({
  planId: { type: Number, default: null },
  item: { type: Object, default: null },
  label: { type: String, default: '' },
  buttonClass: { type: String, default: 'st-icon-btn' }
})
const { t } = useI18n()
const toast = useToast()
const busy = ref(false)

async function open() {
  busy.value = true
  try {
    if (props.planId) await openTaskChat(props.planId)
    else if ((await openTaskChatForItem(props.item)) === 'no-plan') toast.show(t('chat.noPlan'), 'info')
  } catch (e) {
    toast.show(e?.message || t('chat.error'), 'error')
  } finally {
    busy.value = false
  }
}
</script>

<style>
.task-chat-pill { display: inline-flex; align-items: center; gap: 6px; width: fit-content; height: 34px; margin-top: 6px; padding: 0 12px;
  border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
.task-chat-pill:hover { border-color: var(--brand); color: var(--brand-strong); }
.task-chat-pill:disabled { opacity: .6; cursor: progress; }
.task-chat-pill:focus-visible { outline: 2px solid var(--focus-ring, var(--brand)); outline-offset: 2px; }
</style>
