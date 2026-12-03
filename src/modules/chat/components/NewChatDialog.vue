<template>
  <MdModal as-form :open="open" :title="t('chat.new.title')" @close="!busy && emit('close')" @submit="submit">
    <div class="nc">
      <div class="nc__seg" role="group" :aria-label="t('chat.new.title')">
        <button v-for="m in modes" :key="m" type="button" :aria-pressed="mode === m" @click="mode = m">{{ t(`chat.new.${m}`) }}</button>
      </div>

      <template v-if="mode === 'group' || mode === 'announcement'">
        <label class="nc__label" for="nc-title">{{ mode === 'group' ? t('chat.new.groupName') : t('chat.new.announceTitle') }}</label>
        <input id="nc-title" v-model.trim="title" class="nc__input" maxlength="80" />
      </template>

      <template v-if="mode === 'announcement'">
        <label class="nc__label" for="nc-body">{{ t('chat.new.announceBody') }}</label>
        <textarea id="nc-body" v-model="body" class="nc__input" rows="4" maxlength="4000"></textarea>
        <fieldset class="nc__aud">
          <legend class="nc__label">{{ t('chat.new.audience') }}</legend>
          <label><input v-model="audAll" type="checkbox" /> {{ t('chat.new.everyone') }}</label>
          <label v-for="r in AUDIENCE_ROLES" :key="r"><input v-model="audRoles" type="checkbox" :value="r" :disabled="audAll" /> {{ roleLabel(r) }}</label>
        </fieldset>
      </template>

      <template v-else>
        <label class="nc__label" for="nc-search">{{ mode === 'direct' ? t('chat.new.pickPerson') : t('chat.new.pickMembers') }}</label>
        <input id="nc-search" v-model.trim="search" type="search" class="nc__input" :placeholder="t('chat.new.search')" />
        <p v-if="mode === 'group'" class="nc__hint">{{ t('chat.new.selected', { n: picked.length }) }}</p>
        <ul class="nc__people" role="listbox" :aria-multiselectable="mode === 'group'">
          <li v-if="loadingPeople" class="nc__hint">{{ t('chat.loading') }}</li>
          <li v-else-if="!shownPeople.length" class="nc__hint">{{ t('chat.emptyFilter') }}</li>
          <li v-for="p in shownPeople" :key="p.id">
            <button type="button" class="nc__person" role="option" :aria-selected="isPicked(p)" @click="pick(p)">
              <span class="nc__av" aria-hidden="true">{{ initialsOf(p.name) }}</span>
              <span class="nc__pname">{{ p.name }}<small>{{ p.role ? roleLabel(p.role) : '' }}</small></span>
              <span v-if="isPicked(p)" aria-hidden="true">✓</span>
            </button>
          </li>
        </ul>
      </template>

      <p v-if="error" class="nc__error" role="alert">{{ error }}</p>
    </div>

    <template #footer>
      <button type="button" class="md-btn" :disabled="busy" @click="emit('close')">{{ t('chat.cancel') }}</button>
      <button type="submit" class="md-btn md-btn--primary" :disabled="busy || !valid">{{ busy ? t('chat.sending') : t('chat.new.create') }}</button>
    </template>
  </MdModal>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import MdModal from '../../shared/masterdata-ui/MdModal.vue'
import * as api from '../api'
import { refreshConversations } from '../store'
import { AUDIENCE_ROLES, canAnnounce } from '../roles'
import { initialsOf } from '../format'

const props = defineProps({ open: { type: Boolean, default: false } })
const emit = defineEmits(['close', 'created'])
const { t, te } = useI18n()

const modes = canAnnounce() ? ['direct', 'group', 'announcement'] : ['direct', 'group']
const mode = ref('direct')
const title = ref('')
const body = ref('')
const search = ref('')
const people = ref([])
const loadingPeople = ref(false)
const picked = ref([])
const audAll = ref(true)
const audRoles = ref([])
const busy = ref(false)
const error = ref('')

const roleLabel = (r) => {
  const k = `chat.roles.${String(r).toLowerCase().replace(/\s+/g, '_')}`
  return te(k) ? t(k) : r
}
const shownPeople = computed(() => {
  const q = search.value.toLowerCase()
  return people.value.filter((p) => !q || String(p.name || '').toLowerCase().includes(q))
})
const isPicked = (p) => picked.value.some((x) => x.id === p.id)
function pick(p) {
  if (mode.value === 'direct') { picked.value = [p]; return }
  picked.value = isPicked(p) ? picked.value.filter((x) => x.id !== p.id) : [...picked.value, p]
}

const valid = computed(() => {
  if (mode.value === 'direct') return picked.value.length === 1
  if (mode.value === 'group') return !!title.value && picked.value.length >= 2
  return !!title.value && !!body.value.trim() && (audAll.value || audRoles.value.length > 0)
})

async function loadPeople() {
  loadingPeople.value = true
  try { people.value = await api.contacts() } catch { people.value = [] } finally { loadingPeople.value = false }
}

function reset() {
  mode.value = 'direct'; title.value = ''; body.value = ''; search.value = ''
  picked.value = []; audAll.value = true; audRoles.value = []; error.value = ''
}

watch(() => props.open, (v) => { if (v) { reset(); if (!people.value.length) void loadPeople() } })
watch(mode, () => { picked.value = []; error.value = '' })

async function submit() {
  if (!valid.value || busy.value) return
  busy.value = true
  error.value = ''
  try {
    let d
    if (mode.value === 'direct') d = await api.openDirect(picked.value[0].id)
    else if (mode.value === 'group') d = await api.createGroup(title.value, picked.value.map((p) => p.id))
    else d = await api.createAnnouncement(title.value, body.value.trim(), audAll.value ? { all: true } : { roles: audRoles.value })
    await refreshConversations()
    emit('created', d.id)
  } catch (e) {
    error.value = e?.message || t('chat.error')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.nc { display: grid; gap: 8px; }
.nc__seg { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 4px; padding: 4px; border-radius: 12px; background: var(--surface-muted); border: 1px solid var(--border); margin-bottom: 6px; }
.nc__seg button { border: 0; background: transparent; height: 32px; border-radius: 9px; font-weight: 600; font-size: 13px; color: var(--text-muted); cursor: pointer; }
.nc__seg button[aria-pressed="true"] { background: var(--surface); color: var(--text); box-shadow: 0 1px 3px rgba(0,0,0,.12); }
.nc__label { font-size: 13px; font-weight: 600; }
.nc__input { width: 100%; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--text); font: inherit; font-size: 14px; }
.nc__hint { margin: 0; font-size: 12.5px; color: var(--text-muted); padding: 4px 0; }
.nc__people { list-style: none; margin: 0; padding: 0; max-height: 280px; overflow: auto; border: 1px solid var(--border); border-radius: 10px; }
.nc__person { width: 100%; display: flex; align-items: center; gap: 10px; padding: 8px 10px; border: 0; background: transparent; color: var(--text); text-align: left; cursor: pointer; font: inherit; }
.nc__person:hover { background: var(--surface-muted); }
.nc__person[aria-selected="true"] { background: var(--brand-soft); }
.nc__person:focus-visible, .nc__seg button:focus-visible { outline: 2px solid var(--focus-ring, var(--brand)); outline-offset: -2px; }
.nc__av { flex: none; width: 30px; height: 30px; border-radius: 10px; display: grid; place-items: center; font-size: 11px; font-weight: 800; background: var(--surface-muted); }
.nc__pname { flex: 1; display: grid; font-size: 14px; }
.nc__pname small { font-size: 12px; color: var(--text-muted); }
.nc__aud { border: 0; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; font-size: 13.5px; }
.nc__aud legend { grid-column: 1 / -1; margin-bottom: 4px; }
.nc__error { margin: 0; color: var(--danger); font-size: 13px; }
</style>
