<template>
  <MdModal
    :open="visible"
    :title="t('notificationType.formEdit', { name: item?.title_id || item?.code || '' })"
    :subtitle="t('notificationType.formSubtitle')"
    as-form
    @close="onCancel"
    @submit="onSubmit">
    <MdField :label="t('notificationType.col.code')" for-id="nt-code" :hint="t('notificationType.codeHint')">
      <input id="nt-code" :value="item?.code" class="md-input nt-code" readonly />
    </MdField>

    <MdField :label="t('notificationType.col.recipients')" for-id="nt-recipients" :hint="t('notificationType.recipientsHint')">
      <input id="nt-recipients" :value="item?.recipients" class="md-input" readonly />
    </MdField>

    <MdField :label="t('notificationType.col.titleId')" for-id="nt-title-id" required :error="errors.title_id">
      <input id="nt-title-id" v-model.trim="form.title_id" class="md-input" :class="{ 'is-invalid': errors.title_id }" maxlength="120" autocomplete="off" />
    </MdField>

    <MdField :label="t('notificationType.col.titleEn')" for-id="nt-title-en" required :error="errors.title_en">
      <input id="nt-title-en" v-model.trim="form.title_en" class="md-input" :class="{ 'is-invalid': errors.title_en }" maxlength="120" autocomplete="off" />
    </MdField>

    <MdField :label="t('notificationType.col.description')" for-id="nt-desc" full :hint="t('notificationType.descHint')">
      <textarea id="nt-desc" v-model.trim="form.description" class="md-input" rows="3" maxlength="1000" />
    </MdField>

    <MdField :label="t('notificationType.col.status')" full>
      <MdSwitch v-model="form.is_active" :label="form.is_active ? t('notificationType.active') : t('notificationType.inactive')" :description="t('notificationType.activeHint')" />
    </MdField>

    <div v-if="error" class="md-modal__error" role="alert">{{ error }}</div>

    <template #footer>
      <button type="button" class="md-btn" :disabled="submitting" @click="onCancel">{{ t('notificationType.cancel') }}</button>
      <button type="submit" class="md-btn md-btn--primary" :disabled="submitting">
        <MdIcon name="check" />{{ submitting ? t('notificationType.saving') : t('notificationType.saveChanges') }}
      </button>
    </template>
  </MdModal>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { MdModal, MdField, MdIcon, MdSwitch } from '../../../shared/masterdata-ui'

const props = defineProps({
  visible: { type: Boolean, default: false },
  item: { type: Object, default: null },
  submitting: { type: Boolean, default: false },
  error: { type: String, default: '' }
})
const emit = defineEmits(['submit', 'cancel'])
const { t } = useI18n()

const form = ref({ title_id: '', title_en: '', description: '', is_active: true })
const errors = ref({})

watch(
  () => props.visible,
  (val) => {
    if (!val || !props.item) return
    const i = props.item
    form.value = { title_id: i.title_id || '', title_en: i.title_en || '', description: i.description || '', is_active: i.is_active !== false }
    errors.value = {}
  },
  { immediate: true }
)

function onSubmit() {
  const f = form.value
  const errs = {}
  if (!f.title_id) errs.title_id = t('notificationType.titleRequired')
  if (!f.title_en) errs.title_en = t('notificationType.titleRequired')
  errors.value = errs
  if (Object.keys(errs).length) return
  emit('submit', { title_id: f.title_id, title_en: f.title_en, description: f.description, is_active: f.is_active })
}

function onCancel() {
  emit('cancel')
}
</script>

<style scoped>
.nt-code { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; }
</style>
