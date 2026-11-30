<template>
  <MdModal :open="visible" :title="title" :subtitle="t('wageFormula.form.subtitle')" size="lg" as-form @close="emit('cancel')" @submit="submit">
    <div class="wf-grid">
      <MdField :label="t('wageFormula.col.work')" for-id="wf-tow" required :error="errors.tow" :hint="locked ? t('wageFormula.form.lockedHint') : ''">
        <MdDropdown id="wf-tow" v-model="form.tow_id" field :disabled="locked" :invalid="!!errors.tow" :placeholder="t('wageFormula.form.selectWork')"
          :options="works.map((w) => ({ value: String(w.id), label: w.name || `#${w.id}` }))" />
      </MdField>
      <MdField :label="t('wageFormula.col.code')" for-id="wf-code" required :error="errors.code" :hint="locked ? t('wageFormula.form.lockedHint') : t('wageFormula.form.codeHint')">
        <input id="wf-code" v-model.trim="form.code" class="md-input" :class="{ 'is-invalid': errors.code }" maxlength="48" :disabled="locked"
          placeholder="bonus" autocomplete="off" spellcheck="false" style="text-transform: lowercase" />
      </MdField>
      <MdField :label="t('wageFormula.col.name')" for-id="wf-name" required :error="errors.name">
        <input id="wf-name" v-model.trim="form.name" class="md-input" :class="{ 'is-invalid': errors.name }" maxlength="160" :placeholder="t('wageFormula.form.namePlaceholder')" />
      </MdField>
      <MdField :label="t('wageFormula.col.order')" for-id="wf-order" required :hint="t('wageFormula.form.orderHint')">
        <input id="wf-order" v-model="form.sort_order" class="md-input" type="number" step="1" inputmode="numeric" />
      </MdField>
    </div>

    <MdField :label="t('wageFormula.col.expression')" for-id="wf-expr" required full :error="errors.expression" :hint="t('wageFormula.form.exprHint')">
      <textarea id="wf-expr" ref="exprEl" v-model="form.expression" class="md-input wf-code" :class="{ 'is-invalid': errors.expression }"
        rows="3" maxlength="1000" spellcheck="false" placeholder="if(cmp(BONUS_CONDITION, TBS, TBS_BASIS), TBS_BONUS, 0)" />
    </MdField>

    <div v-if="form.tow_id" class="wf-vars" :aria-label="t('wageFormula.form.variables')">
      <p class="wf-vars__t">{{ t('wageFormula.form.variables') }} <span>{{ t('wageFormula.form.variablesHint') }}</span></p>
      <p v-if="varsError" class="md-muted">{{ varsError }}</p>
      <div v-for="k in KINDS" :key="k" class="wf-vars__row">
        <template v-if="varsOf(k).length">
          <span class="wf-vars__k">{{ t(`wageFormula.kind.${k}`) }}</span>
          <button v-for="v in varsOf(k)" :key="v.name" type="button" class="md-chip wf-chip" :title="v.label" @click="insert(v.name)">
            <code>{{ v.name }}</code><small v-if="v.value !== null && v.value !== undefined">= {{ v.value }}</small>
          </button>
        </template>
      </div>
      <p class="wf-vars__fn">{{ t('wageFormula.form.functions') }} <code>if(syarat, ya, tidak)</code> <code>cmp(OPERATOR, a, b)</code> <code>min</code> <code>max</code> <code>round(x, digit)</code> <code>floor</code> <code>ceil</code> <code>abs</code></p>
    </div>

    <div class="wf-grid">
      <MdSwitch v-model="form.include_in_total" :label="t('wageFormula.form.includeLabel')" :description="t('wageFormula.form.includeHint')" />
      <div />
      <MdField :label="t('wageFormula.col.from')" for-id="wf-from" required :error="errors.from" :hint="t('wageFormula.form.fromHint')">
        <input id="wf-from" v-model="form.effective_from" class="md-input" :class="{ 'is-invalid': errors.from }" type="date" />
      </MdField>
      <MdField :label="t('wageFormula.col.to')" for-id="wf-to" :error="errors.to" :hint="t('wageFormula.form.optional')">
        <input id="wf-to" v-model="form.effective_to" class="md-input" :class="{ 'is-invalid': errors.to }" type="date" :min="form.effective_from || undefined" />
      </MdField>
    </div>

    <MdField :label="t('wageFormula.col.notes')" for-id="wf-notes" full :hint="t('wageFormula.form.optional')">
      <textarea id="wf-notes" v-model.trim="form.notes" class="md-input" rows="2" maxlength="1000" style="resize: none" />
    </MdField>

    <section v-if="form.tow_id && volumeVars.length" class="wf-try" :aria-label="t('wageFormula.try.title')">
      <div class="wf-try__h">
        <b>{{ t('wageFormula.try.title') }}</b>
        <span class="md-muted">{{ t('wageFormula.try.hint') }}</span>
      </div>
      <div class="wf-try__in">
        <label v-for="v in volumeVars" :key="v.name">
          <span>{{ v.label || v.name }} <code>{{ v.name }}</code></span>
          <input v-model="sample[v.name]" class="md-input" type="number" step="any" inputmode="decimal" />
        </label>
        <button type="button" class="md-btn" :disabled="trying" @click="tryIt"><MdIcon name="refresh" />{{ trying ? t('wageFormula.try.running') : t('wageFormula.try.run') }}</button>
      </div>
      <div v-if="tryResult" class="wf-try__out" role="status">
        <p v-if="tryResult.error" class="wf-try__err">{{ tryResult.error }}</p>
        <ul>
          <li v-for="c in tryResult.components" :key="c.code" :class="{ me: c.code === form.code.toLowerCase(), helper: !c.include_in_total }">
            <span>{{ c.name }} <code>{{ c.code }}</code><small v-if="!c.include_in_total"> · {{ t('wageFormula.helper') }}</small></span>
            <b>{{ c.include_in_total ? money(c.value) : num(c.value) }}</b>
          </li>
        </ul>
        <p v-if="tryResult.total !== null" class="wf-try__total"><span>{{ t('wageFormula.try.total') }}</span><b>{{ money(tryResult.total) }}</b></p>
      </div>
    </section>

    <div v-if="error" class="md-modal__error" role="alert">{{ error }}</div>

    <template #footer>
      <button type="button" class="md-btn" :disabled="submitting" @click="emit('cancel')">{{ t('wageFormula.form.cancel') }}</button>
      <button type="submit" class="md-btn md-btn--primary" :disabled="submitting">
        <MdIcon name="check" />{{ submitting ? t('wageFormula.form.saving') : mode === 'edit' ? t('wageFormula.form.saveChanges') : mode === 'version' ? t('wageFormula.newVersion') : t('wageFormula.add') }}
      </button>
    </template>
  </MdModal>
</template>

<script setup>
// mode: create | edit | version. Jenis pekerjaan dan kode terkunci untuk edit/versi baru.
// Uji coba memakai rumus tersimpan yang berlaku hari ini, dengan komponen ini diganti isian formulir.
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { currentIntlLocale } from '../../../../i18n'
import { listVariables, previewWage, formulaStatus } from '../model'
import { MdModal, MdField, MdDropdown, MdIcon, MdSwitch } from '../../../shared/masterdata-ui'

const props = defineProps({
  visible: Boolean,
  mode: { type: String, default: 'create' },
  item: Object,
  works: { type: Array, default: () => [] },
  rows: { type: Array, default: () => [] },
  submitting: Boolean,
  error: { type: String, default: '' }
})
const emit = defineEmits(['submit', 'cancel'])
const { t } = useI18n()
const KINDS = ['volume', 'param', 'rule', 'component']
const CODE_RE = /^[a-z][a-z0-9_]{0,47}$/
const locked = computed(() => props.mode !== 'create')
const title = computed(() => props.mode === 'edit' ? t('wageFormula.form.edit', { name: props.item?.name || '' })
  : props.mode === 'version' ? t('wageFormula.form.version', { name: props.item?.name || '' }) : t('wageFormula.form.add'))

const today = () => new Date().toISOString().slice(0, 10)
const empty = () => ({ tow_id: '', code: '', name: '', expression: '', sort_order: 10, include_in_total: true, effective_from: today(), effective_to: '', notes: '' })
const form = reactive(empty())
const errors = reactive({ tow: '', code: '', name: '', expression: '', from: '', to: '' })
const exprEl = ref(null)
const vars = ref([]); const varsError = ref('')
const sample = reactive({}); const tryResult = ref(null); const trying = ref(false)

const orderOf = (code) => props.rows.find((r) => String(r.tow_id) === String(form.tow_id) && r.code === code)?.sort_order
const varsOf = (k) => vars.value.filter((v) => v.kind === k && (k !== 'component' ||
  (v.name !== form.code.toLowerCase() && Number(orderOf(v.name)) < Number(form.sort_order))))
const volumeVars = computed(() => varsOf('volume'))
const money = (n) => `Rp${Number(n || 0).toLocaleString(currentIntlLocale(), { maximumFractionDigits: 2 })}`
// Komponen bantu (mis. target pohon) bukan rupiah: tampilkan sebagai angka biasa.
const num = (n) => Number(n || 0).toLocaleString(currentIntlLocale(), { maximumFractionDigits: 2 })

watch(() => props.visible, (visible) => {
  if (!visible) return
  const r = props.item
  Object.assign(form, empty(), r ? {
    tow_id: String(r.tow_id), code: r.code, name: r.name, expression: r.expression, sort_order: r.sort_order,
    include_in_total: r.include_in_total !== false,
    effective_from: props.mode === 'version' ? today() : (r.effective_from || today()),
    effective_to: props.mode === 'version' ? '' : (r.effective_to || ''),
    notes: props.mode === 'version' ? '' : (r.notes || '')
  } : {})
  Object.keys(errors).forEach((k) => { errors[k] = '' })
  tryResult.value = null
}, { immediate: true })

watch(() => [props.visible, form.tow_id], async ([visible, tow]) => {
  vars.value = []; varsError.value = ''
  if (!visible || !tow) return
  try {
    vars.value = await listVariables(tow)
    for (const v of vars.value.filter((x) => x.kind === 'volume')) if (sample[v.name] === undefined) sample[v.name] = 100
  } catch (err) {
    varsError.value = err?.message || t('wageFormula.form.variablesFailed')
  }
})

async function insert(name) {
  const el = exprEl.value
  const s = form.expression
  const at = el && typeof el.selectionStart === 'number' ? el.selectionStart : s.length
  const end = el && typeof el.selectionEnd === 'number' ? el.selectionEnd : at
  form.expression = `${s.slice(0, at)}${name}${s.slice(end)}`
  await nextTick()
  if (el) { el.focus(); el.setSelectionRange(at + name.length, at + name.length) }
}

/** Rumus untuk uji coba: komponen berlaku hari ini milik jenis pekerjaan ini, diganti/ditambah isian formulir. */
function draftFormulas() {
  const own = props.rows
    .filter((r) => String(r.tow_id) === String(form.tow_id) && formulaStatus(r) === 'current' && r.code !== form.code.toLowerCase())
    .map((r) => ({ code: r.code, name: r.name, expression: r.expression, sort_order: r.sort_order, include_in_total: r.include_in_total }))
  if (form.code && form.expression) {
    own.push({ code: form.code.toLowerCase(), name: form.name || form.code, expression: form.expression, sort_order: Number(form.sort_order) || 0, include_in_total: form.include_in_total })
  }
  return own.sort((a, b) => a.sort_order - b.sort_order)
}

async function tryIt() {
  trying.value = true
  try {
    const volumes = Object.fromEntries(volumeVars.value.map((v) => [v.name, Number(sample[v.name]) || 0]))
    tryResult.value = await previewWage({ towId: Number(form.tow_id), volumes, formulas: draftFormulas() })
  } catch (err) {
    tryResult.value = { error: err?.message || t('wageFormula.try.failed'), components: [], total: null }
  } finally {
    trying.value = false
  }
}

function submit() {
  const code = form.code.toLowerCase()
  errors.tow = form.tow_id ? '' : t('wageFormula.form.workRequired')
  errors.code = CODE_RE.test(code) ? '' : t('wageFormula.form.codeInvalid')
  errors.name = form.name ? '' : t('wageFormula.form.nameRequired')
  errors.expression = form.expression.trim() ? '' : t('wageFormula.form.exprRequired')
  errors.from = form.effective_from ? '' : t('wageFormula.form.fromRequired')
  errors.to = form.effective_to && form.effective_to < form.effective_from ? t('wageFormula.form.toBeforeFrom') : ''
  if (Object.values(errors).some(Boolean)) return
  const payload = {
    name: form.name, expression: form.expression.trim(), sort_order: Number(form.sort_order) || 0,
    include_in_total: form.include_in_total, effective_from: form.effective_from, effective_to: form.effective_to || null,
    notes: form.notes || null
  }
  if (props.mode !== 'edit') Object.assign(payload, { tow_id: Number(form.tow_id), code })
  emit('submit', payload)
}
</script>

<style scoped>
.wf-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 16px; }
.wf-code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px; resize: vertical; }
.wf-vars { border: 1px dashed var(--border); border-radius: 12px; padding: 10px 12px; display: flex; flex-direction: column; gap: 6px; }
.wf-vars__t { margin: 0; font-size: 13px; font-weight: 700; }
.wf-vars__t span { font-weight: 400; color: var(--text-muted); }
.wf-vars__row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.wf-vars__row:empty { display: none; }
.wf-vars__k { font-size: 12px; color: var(--text-muted); min-width: 96px; }
.wf-chip small { margin-left: 4px; color: var(--text-muted); }
.wf-vars__fn { margin: 2px 0 0; font-size: 12px; color: var(--text-muted); display: flex; flex-wrap: wrap; gap: 6px; }
.wf-try { border: 1px solid var(--border); border-radius: 12px; padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.wf-try__h { display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; }
.wf-try__in { display: flex; gap: 12px; align-items: flex-end; flex-wrap: wrap; }
.wf-try__in label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--text-muted); min-width: 150px; }
.wf-try__out ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.wf-try__out li { display: flex; justify-content: space-between; gap: 12px; font-size: 13px; padding: 4px 8px; border-radius: 8px; }
.wf-try__out li.me { background: color-mix(in srgb, var(--brand) 14%, transparent); }
.wf-try__out li.helper { color: var(--text-muted); }
.wf-try__total { margin: 6px 0 0; display: flex; justify-content: space-between; padding: 6px 8px; border-top: 1px solid var(--border); font-size: 14px; }
.wf-try__err { margin: 0; color: var(--danger, #dc2626); font-size: 13px; }
@media (max-width: 640px) { .wf-grid { grid-template-columns: 1fr; } }
</style>
