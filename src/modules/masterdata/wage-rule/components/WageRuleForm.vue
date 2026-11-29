<template>
  <MdModal
    :open="visible"
    :title="title"
    :subtitle="mode === 'version' ? t('wageRule.form.versionSubtitle') : t('wageRule.form.subtitle')"
    as-form
    @close="emit('cancel')"
    @submit="submit">
    <MdField :label="t('wageRule.col.code')" for-id="wr-code" required :error="errors.code"
      :hint="locked ? t('wageRule.form.lockedHint') : t('wageRule.form.codeHint')">
      <input id="wr-code" v-model.trim="form.code" class="md-input" :class="{ 'is-invalid': errors.code }" maxlength="64"
        :disabled="locked" placeholder="BONUS_CONDITION" autocomplete="off" spellcheck="false" style="text-transform: uppercase" />
    </MdField>

    <MdField :label="t('wageRule.col.scope')" for-id="wr-scope" :hint="t('wageRule.form.scopeHint')">
      <MdDropdown id="wr-scope" v-model="form.tow_id" field :disabled="locked" :placeholder="t('wageRule.allWork')"
        :options="scopeOptions" />
    </MdField>

    <MdField :label="t('wageRule.col.name')" for-id="wr-name" required full :error="errors.name">
      <input id="wr-name" v-model.trim="form.name" class="md-input" :class="{ 'is-invalid': errors.name }" maxlength="160"
        :placeholder="t('wageRule.form.namePlaceholder')" autocomplete="off" />
    </MdField>

    <MdField :label="t('wageRule.col.description')" for-id="wr-desc" full :hint="t('wageRule.form.optional')">
      <textarea id="wr-desc" v-model.trim="form.description" class="md-input" rows="2" maxlength="500" style="resize: none" />
    </MdField>

    <MdField :label="t('wageRule.col.valueType')" for-id="wr-type" required :hint="locked ? t('wageRule.form.lockedHint') : ''">
      <MdDropdown id="wr-type" v-model="form.value_type" field :disabled="locked"
        :options="types.map((v) => ({ value: v, label: t(`wageRule.type.${v}`) }))" />
    </MdField>

    <MdField v-if="form.value_type === 'number'" :label="t('wageRule.col.value')" for-id="wr-num" required :error="errors.value">
      <input id="wr-num" v-model="form.value_number" class="md-input" :class="{ 'is-invalid': errors.value }" type="number" step="any" inputmode="decimal" />
    </MdField>
    <MdField v-else-if="form.value_type === 'choice'" :label="t('wageRule.col.value')" for-id="wr-choice" required :error="errors.value">
      <MdDropdown id="wr-choice" v-model="form.value_text" field :invalid="!!errors.value" :placeholder="t('wageRule.form.selectValue')"
        :options="choiceList.map((v) => ({ value: v, label: v }))" />
    </MdField>
    <MdField v-else-if="form.value_type === 'boolean'" :label="t('wageRule.col.value')" for-id="wr-bool" required :error="errors.value">
      <MdDropdown id="wr-bool" v-model="form.value_text" field
        :options="[{ value: 'true', label: t('wageRule.yes') }, { value: 'false', label: t('wageRule.no') }]" />
    </MdField>
    <MdField v-else :label="t('wageRule.col.value')" for-id="wr-text" required :error="errors.value">
      <input id="wr-text" v-model.trim="form.value_text" class="md-input" :class="{ 'is-invalid': errors.value }" maxlength="160" />
    </MdField>

    <MdField v-if="form.value_type === 'choice'" :label="t('wageRule.col.allowed')" for-id="wr-allowed" required full
      :error="errors.allowed" :hint="t('wageRule.form.allowedHint')">
      <input id="wr-allowed" v-model="form.allowed" class="md-input" :class="{ 'is-invalid': errors.allowed }" maxlength="300"
        placeholder=">, >=" autocomplete="off" />
    </MdField>

    <MdField v-if="form.value_type === 'number'" :label="t('wageRule.col.unit')" for-id="wr-unit" :hint="t('wageRule.form.optional')">
      <MdDropdown id="wr-unit" v-model="form.unit_id" field :placeholder="t('wageRule.form.noUnit')"
        :options="[{ value: '', label: t('wageRule.form.noUnit') }, ...units.map((u) => ({ value: String(u.id), label: u.name || `#${u.id}` }))]" />
    </MdField>

    <MdField :label="t('wageRule.col.from')" for-id="wr-from" required :error="errors.from" :hint="t('wageRule.form.fromHint')">
      <input id="wr-from" v-model="form.effective_from" class="md-input" :class="{ 'is-invalid': errors.from }" type="date" />
    </MdField>
    <MdField :label="t('wageRule.col.to')" for-id="wr-to" :error="errors.to" :hint="t('wageRule.form.toHint')">
      <input id="wr-to" v-model="form.effective_to" class="md-input" :class="{ 'is-invalid': errors.to }" type="date" :min="form.effective_from || undefined" />
    </MdField>

    <MdField :label="t('wageRule.col.notes')" for-id="wr-notes" full :hint="t('wageRule.form.notesHint')">
      <textarea id="wr-notes" v-model.trim="form.notes" class="md-input" rows="3" maxlength="1000" style="resize: none" />
    </MdField>

    <div v-if="error" class="md-modal__error" role="alert">{{ error }}</div>

    <template #footer>
      <button type="button" class="md-btn" :disabled="submitting" @click="emit('cancel')">{{ t('wageRule.form.cancel') }}</button>
      <button type="submit" class="md-btn md-btn--primary" :disabled="submitting">
        <MdIcon name="check" />{{ submitting ? t('wageRule.form.saving') : mode === 'edit' ? t('wageRule.form.saveChanges') : mode === 'version' ? t('wageRule.newVersion') : t('wageRule.add') }}
      </button>
    </template>
  </MdModal>
</template>

<script setup>
import { computed, reactive, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { MdModal, MdField, MdDropdown, MdIcon } from '../../../shared/masterdata-ui'

// mode: create (aturan baru), edit (ubah versi ini), version (versi baru dari aturan ini).
// Kode, lingkup, dan jenis nilai terkunci untuk edit dan versi baru (server juga menolak).
const props = defineProps({
  visible: Boolean,
  mode: { type: String, default: 'create' },
  item: Object,
  works: { type: Array, default: () => [] },
  units: { type: Array, default: () => [] },
  submitting: Boolean,
  error: { type: String, default: '' }
})
const emit = defineEmits(['submit', 'cancel'])
const { t } = useI18n()
const types = ['number', 'choice', 'boolean', 'text']
const CODE_RE = /^[A-Z][A-Z0-9_]{1,63}$/
const locked = computed(() => props.mode !== 'create')
const title = computed(() => props.mode === 'edit'
  ? t('wageRule.form.edit', { name: props.item?.name || '' })
  : props.mode === 'version' ? t('wageRule.form.version', { name: props.item?.name || '' }) : t('wageRule.form.add'))

const today = () => new Date().toISOString().slice(0, 10)
const empty = () => ({ code: '', name: '', description: '', tow_id: '', value_type: 'number', value_number: '', value_text: '',
  allowed: '', unit_id: '', effective_from: today(), effective_to: '', notes: '' })
const form = reactive(empty())
const errors = reactive({ code: '', name: '', value: '', allowed: '', from: '', to: '' })

const scopeOptions = computed(() => [{ value: '', label: t('wageRule.allWork') },
  ...props.works.map((w) => ({ value: String(w.id), label: w.name || `#${w.id}` }))])
const choiceList = computed(() => [...new Set(String(form.allowed).split(',').map((s) => s.trim()).filter(Boolean))])

watch(() => props.visible, (visible) => {
  if (!visible) return
  const r = props.item
  Object.assign(form, empty(), r ? {
    code: r.code || '', name: r.name || '', description: r.description || '',
    tow_id: r.tow_id ? String(r.tow_id) : '', value_type: r.value_type || 'number',
    value_number: r.value_number ?? '', value_text: r.value_text ?? '',
    allowed: Array.isArray(r.allowed_values) ? r.allowed_values.join(', ') : '',
    unit_id: r.unit_id ? String(r.unit_id) : '',
    effective_from: props.mode === 'version' ? today() : (r.effective_from || today()),
    effective_to: props.mode === 'version' ? '' : (r.effective_to || ''),
    notes: props.mode === 'version' ? '' : (r.notes || '')
  } : {})
  Object.keys(errors).forEach((k) => { errors[k] = '' })
}, { immediate: true })

function submit() {
  const code = form.code.toUpperCase()
  errors.code = CODE_RE.test(code) ? '' : t('wageRule.form.codeInvalid')
  errors.name = form.name ? '' : t('wageRule.form.nameRequired')
  errors.allowed = form.value_type === 'choice' && choiceList.value.length < 2 ? t('wageRule.form.allowedRequired') : ''
  if (form.value_type === 'number') {
    errors.value = form.value_number !== '' && Number.isFinite(Number(form.value_number)) ? '' : t('wageRule.form.valueRequired')
  } else if (form.value_type === 'choice') {
    errors.value = choiceList.value.includes(form.value_text) ? '' : t('wageRule.form.valueNotInList')
  } else {
    errors.value = form.value_text ? '' : t('wageRule.form.valueRequired')
  }
  errors.from = form.effective_from ? '' : t('wageRule.form.fromRequired')
  errors.to = form.effective_to && form.effective_from && form.effective_to < form.effective_from ? t('wageRule.form.toBeforeFrom') : ''
  if (Object.values(errors).some(Boolean)) return
  const payload = {
    name: form.name,
    description: form.description || null,
    value_number: form.value_type === 'number' ? Number(form.value_number) : null,
    value_text: form.value_type === 'number' ? null : form.value_text,
    allowed_values: form.value_type === 'choice' ? choiceList.value : null,
    unit_id: form.value_type === 'number' && form.unit_id ? Number(form.unit_id) : null,
    effective_from: form.effective_from,
    effective_to: form.effective_to || null,
    notes: form.notes || null
  }
  if (props.mode !== 'edit') {
    Object.assign(payload, { code, tow_id: form.tow_id ? Number(form.tow_id) : null, value_type: form.value_type })
  }
  emit('submit', payload)
}
</script>
