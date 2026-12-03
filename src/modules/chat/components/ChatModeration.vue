<template>
  <section class="mo" :aria-label="t('chat.mod.title')">
    <header class="mo__head">
      <button v-if="showBack" type="button" class="mo__icon mo__back" :aria-label="t('chat.back')" @click="emit('back')">←</button>
      <div class="mo__title">
        <strong>{{ t('chat.mod.title') }}</strong>
        <span>{{ t('chat.mod.subtitle') }}</span>
      </div>
      <div class="mo__seg" role="group" :aria-label="t('chat.mod.status')">
        <button v-for="s in STATUSES" :key="s" type="button" :aria-pressed="status === s" @click="status = s">{{ t(`chat.mod.st.${s}`) }}</button>
      </div>
    </header>

    <div class="mo__body">
      <p v-if="loading" class="mo__state">{{ t('chat.loading') }}</p>
      <div v-else-if="error" class="mo__state">
        <p>{{ t('chat.error') }}</p>
        <button type="button" class="mo__link" @click="load">{{ t('chat.retry') }}</button>
      </div>
      <div v-else-if="!reports.length" class="mo__state">
        <div class="mo__empty-ic" aria-hidden="true">🛡️</div>
        <p>{{ status === 'open' ? t('chat.mod.emptyOpen') : t('chat.mod.empty') }}</p>
      </div>

      <article v-for="r in reports" :key="r.id" class="mo__item">
        <div class="mo__meta">
          <strong>{{ r.message.sender?.name || '—' }}</strong>
          <span>{{ t('chat.ctx.reportedBy', { name: r.reporter?.name || '—' }) }} · {{ when(r.created_at) }}</span>
        </div>
        <blockquote class="mo__msg" :class="{ 'is-deleted': r.message.deleted }">
          {{ r.message.deleted ? t('chat.deleted') : (r.message.body || kindLabel(r.message.kind)) }}
        </blockquote>
        <p class="mo__reason"><b>{{ t('chat.ctx.reason') }}:</b> {{ r.reason }}</p>
        <div class="mo__actions">
          <RouterLink class="mo__btn" :to="`/chat/${r.message.conversation_id}`">{{ t('chat.mod.openConversation') }}</RouterLink>
          <template v-if="r.status === 'open'">
            <button type="button" class="mo__btn" :disabled="busy === r.id" @click="handle(r, 'dismissed')">{{ t('chat.ctx.dismiss') }}</button>
            <button type="button" class="mo__btn mo__btn--danger" :disabled="busy === r.id || r.message.deleted"
              @click="handle(r, 'actioned', true)">🗑 {{ t('chat.ctx.deleteReported') }}</button>
          </template>
          <span v-else class="mo__done">{{ t(`chat.mod.st.${r.status}`) }}</span>
        </div>
      </article>
    </div>
  </section>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import * as api from '../api'
import { chat } from '../store'
import { listTime, clock } from '../format'
import { useToast } from '../../../utils/toast'

defineProps({ showBack: { type: Boolean, default: false } })
const emit = defineEmits(['back', 'changed'])
const { t } = useI18n()
const toast = useToast()

const STATUSES = ['open', 'actioned', 'dismissed']
const status = ref('open')
const reports = ref([])
const loading = ref(false)
const error = ref(null)
const busy = ref(null)

const when = (iso) => `${listTime(iso)} ${clock(iso)}`.trim()
const kindLabel = (k) => t(`chat.${k === 'image' ? 'photo' : k === 'voice' ? 'voice' : 'location'}`)

async function load() {
  loading.value = true
  error.value = null
  try { reports.value = await api.listReports(status.value) } catch (e) { error.value = e } finally { loading.value = false }
}

async function handle(r, next, del = false) {
  busy.value = r.id
  try {
    await api.handleReport(r.id, next, del)
    reports.value = reports.value.filter((x) => x.id !== r.id)
    toast.show(del ? t('chat.mod.deletedToast') : t('chat.mod.dismissedToast'), 'success')
    chat.reportsRev++
    emit('changed')
  } catch (e) {
    toast.show(e?.message || t('chat.error'), 'error')
  } finally {
    busy.value = null
  }
}

watch(status, load, { immediate: true })
defineExpose({ reload: load })
</script>

<style scoped>
.mo { display: flex; flex-direction: column; min-height: 0; min-width: 0; background: var(--bg); }
.mo__head { min-height: 60px; flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 8px 16px; background: var(--surface); border-bottom: 1px solid var(--border); }
.mo__title { flex: 1; min-width: 180px; display: grid; }
.mo__title strong { font-size: 15px; }
.mo__title span { font-size: 12.5px; color: var(--text-muted); }
.mo__icon { width: 38px; height: 38px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text); cursor: pointer; }
@media (min-width: 921px) { .mo__back { display: none; } }
.mo__seg { display: flex; gap: 4px; padding: 4px; border-radius: 12px; background: var(--surface-muted); border: 1px solid var(--border); }
.mo__seg button { border: 0; background: transparent; height: 30px; padding: 0 12px; border-radius: 9px; font-weight: 600; font-size: 12.5px; color: var(--text-muted); cursor: pointer; }
.mo__seg button[aria-pressed="true"] { background: var(--surface); color: var(--text); box-shadow: 0 1px 3px rgba(0,0,0,.12); }
.mo__body { flex: 1; overflow: auto; padding: 16px 20px; display: grid; align-content: start; gap: 12px; }
.mo__state { text-align: center; color: var(--text-muted); font-size: 13.5px; padding: 40px 0; }
.mo__empty-ic { font-size: 36px; margin-bottom: 6px; }
.mo__link { border: 0; background: none; color: var(--brand-strong); font-weight: 700; cursor: pointer; }
.mo__item { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-md, 12px); padding: 14px 16px; display: grid; gap: 8px; max-width: 760px; }
.mo__meta { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; font-size: 13.5px; }
.mo__meta span { color: var(--text-muted); font-size: 12.5px; }
.mo__msg { margin: 0; padding: 8px 12px; border-left: 3px solid var(--brand); background: var(--surface-muted); border-radius: 6px; font-size: 14px; white-space: pre-wrap; word-break: break-word; }
.mo__msg.is-deleted { color: var(--text-muted); font-style: italic; border-left-color: var(--border); }
.mo__reason { margin: 0; font-size: 13px; }
.mo__actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.mo__btn { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; text-decoration: none; }
.mo__btn:hover { border-color: var(--brand); }
.mo__btn:disabled { opacity: .55; cursor: default; }
.mo__btn--danger { color: var(--danger); }
.mo__done { font-size: 12.5px; color: var(--text-muted); }
.mo__btn:focus-visible, .mo__seg button:focus-visible, .mo__icon:focus-visible { outline: 2px solid var(--focus-ring, var(--brand)); outline-offset: 2px; }
</style>
