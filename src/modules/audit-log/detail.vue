<template>
  <div class="h-screen flex bg-transparent max-[920px]:flex-col">
    <BaseSidebar :items="navigation" :user="user" />
    <div class="flex-1 min-w-0 flex flex-col overflow-hidden">
      <BaseHeader :eyebrow="t('auditLog.eyebrow')" :title="t('auditLog.detail.title')" :notifications="0" :user="user" :on-logout="logoutFromKeycloak" />
      <main class="flex-1 min-w-0 p-6 overflow-y-auto max-[920px]:p-4.5">
        <MdPage :title="event ? summaryOf(event) : t('auditLog.detail.title')" :description="event ? formatAuditDate(event.created_at, true) : ''" :crumb="t('nav.auditLog')">
          <template #actions>
            <button type="button" class="md-btn" @click="router.push('/audit-log')"><MdIcon name="chevronLeft" />{{ t('auditLog.detail.back') }}</button>
          </template>

          <div v-if="loading" class="md-panel al-state">{{ t('auditLog.detail.loading') }}</div>
          <div v-else-if="error" class="md-panel al-state al-state--err" role="alert"><MdIcon name="alert" />{{ error }}</div>
          <template v-else-if="event">
            <section class="md-panel al-sec" :aria-label="t('auditLog.detail.summary')">
              <div class="al-grid">
                <div class="al-f"><span>{{ t('auditLog.field.outcome') }}</span><b><MdBadge :tone="OUTCOME_TONE[event.outcome] || 'neutral'">{{ outcomeLabel(event.outcome) }}</MdBadge></b></div>
                <div class="al-f"><span>{{ t('auditLog.list.actor') }}</span>
                  <b>{{ event.actor_type === 'user' && event.actor_id ? userName(event.actor_id) : t('auditLog.list.system') }}</b>
                  <small v-if="event.user_access">{{ event.user_access }}</small></div>
                <div class="al-f"><span>{{ t('auditLog.list.module') }}</span><b>{{ moduleLabel(event.module) }}</b></div>
                <div class="al-f"><span>{{ t('auditLog.filter.entity') }}</span><b>{{ entityLabel(event.entity_type) }}</b><small v-if="event.entity_id">ID {{ event.entity_id }}</small></div>
                <div class="al-f"><span>{{ t('auditLog.field.occurredAt') }}</span><b>{{ formatAuditDate(event.occurred_at || event.created_at, true) }}</b></div>
                <div class="al-f"><span>{{ t('auditLog.field.source') }}</span><b>{{ event.source || '—' }}</b></div>
                <div v-if="event.reason_code || event.reason" class="al-f al-f--wide"><span>{{ t('auditLog.field.reason') }}</span>
                  <b>{{ event.reason || '—' }}</b><small v-if="event.reason_code"><code>{{ event.reason_code }}</code></small></div>
              </div>
            </section>

            <section class="md-panel al-sec" aria-labelledby="al-changes">
              <h2 id="al-changes">{{ t('auditLog.detail.dataChanges') }} <span class="md-muted">{{ changeHint }}</span></h2>
              <div v-if="changes.length" class="al-table-wrap">
                <table class="al-table">
                  <thead>
                    <tr>
                      <th>{{ t('auditLog.detail.field') }}</th>
                      <th v-if="hasBefore">{{ t('auditLog.detail.before') }}</th>
                      <th v-if="hasAfter">{{ t('auditLog.detail.after') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="c in changes" :key="c.key">
                      <td><b>{{ c.label }}</b><small v-if="c.label !== c.key"><code>{{ c.key }}</code></small></td>
                      <td v-if="c.missing" :colspan="(hasBefore ? 1 : 0) + (hasAfter ? 1 : 0)" class="md-muted al-missing">{{ t('auditLog.detail.notRecorded') }}</td>
                      <template v-else>
                        <td v-if="hasBefore" class="al-old"><span class="al-val">{{ readableValue(c.key, c.before, userName) }}</span></td>
                        <td v-if="hasAfter" class="al-new"><span class="al-val">{{ readableValue(c.key, c.after, userName) }}</span></td>
                      </template>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p v-else class="md-muted al-none">{{ t('auditLog.detail.noChanges') }}</p>
            </section>

            <details class="md-panel al-sec al-tech">
              <summary>{{ t('auditLog.detail.technical') }}</summary>
              <div class="al-grid">
                <div class="al-f"><span>{{ t('auditLog.field.action') }}</span><code>{{ event.action }}</code></div>
                <div class="al-f"><span>{{ t('auditLog.field.entityType') }}</span><code>{{ event.entity_type }}</code></div>
                <div class="al-f"><span>{{ t('auditLog.field.actorId') }}</span><code>{{ event.actor_id || '—' }}</code></div>
                <div class="al-f"><span>{{ t('auditLog.field.actorType') }}</span><code>{{ event.actor_type || '—' }}</code></div>
                <div class="al-f"><span>{{ t('auditLog.field.issuer') }}</span><code>{{ event.actor_issuer || '—' }}</code></div>
                <div class="al-f"><span>{{ t('auditLog.field.rolesSnapshot') }}</span><code>{{ displayValue(event.user_roles) }}</code></div>
                <div class="al-f"><span>{{ t('auditLog.field.requestId') }}</span><code>{{ event.request_id || '—' }}</code></div>
                <div class="al-f"><span>{{ t('auditLog.field.correlationId') }}</span><code>{{ event.correlation_id || '—' }}</code></div>
                <div class="al-f"><span>{{ t('auditLog.field.operationId') }}</span><code>{{ event.operation_id || '—' }}</code></div>
                <div class="al-f"><span>{{ t('auditLog.field.ipAddress') }}</span><code>{{ event.ip_address || '—' }}</code></div>
                <div class="al-f"><span>{{ t('auditLog.field.schemaVersion') }}</span><code>{{ event.schema_version ?? '—' }}</code></div>
                <div class="al-f"><span>{{ t('auditLog.field.createdAt') }}</span><code>{{ formatAuditDate(event.created_at, true) }}</code></div>
              </div>
              <div class="al-raw">
                <div><h3>{{ t('auditLog.detail.before') }}</h3><pre>{{ pretty(event.old_value) }}</pre></div>
                <div><h3>{{ t('auditLog.detail.after') }}</h3><pre>{{ pretty(event.new_value) }}</pre></div>
              </div>
            </details>
          </template>
        </MdPage>
      </main>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import BaseHeader from '../shared/header'
import BaseSidebar from '../shared/sidebar'
import { logoutFromKeycloak, profileToUser, getAuthenticatedUser } from '../../auth/keycloak'
import { useAppStore } from '../../stores'
import { useUserNames } from '../../auth/useUserNames'
import { navigation as sharedNavigation } from '../shared/navigation'
import { MdPage, MdBadge, MdIcon } from '../shared/masterdata-ui'
import { OUTCOME_TONE, diffRows, displayValue, entityLabel, formatAuditDate, moduleLabel, outcomeLabel, readableValue, summaryOf } from './model'

const props = defineProps({ controller: { type: Object, required: true } })
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const appStore = useAppStore()
const { userName } = useUserNames()
const user = computed(() => profileToUser(appStore.profile) || getAuthenticatedUser())
const navigation = sharedNavigation
const event = ref(null)
const loading = ref(true)
const error = ref('')

const changes = computed(() => diffRows(event.value))
const hasBefore = computed(() => changes.value.some((c) => c.hasBefore))
const hasAfter = computed(() => changes.value.some((c) => c.hasAfter))
const changeHint = computed(() => {
  if (!changes.value.length) return ''
  if (hasBefore.value && hasAfter.value) return t('auditLog.detail.changedFields', { n: changes.value.length })
  return hasAfter.value ? t('auditLog.detail.createdFields', { n: changes.value.length }) : t('auditLog.detail.deletedFields', { n: changes.value.length })
})
const pretty = (v) => (v === null || v === undefined ? '—' : JSON.stringify(v, null, 2))

onMounted(async () => {
  const createdAt = String(route.query.created_at || '')
  if (!route.params.id || !createdAt) {
    error.value = t('auditLog.detail.incomplete')
    loading.value = false
    return
  }
  try {
    event.value = await props.controller.fetchEvent(String(route.params.id), createdAt)
    if (!event.value) error.value = t('auditLog.detail.notFound')
  } catch (cause) {
    error.value = cause?.message || cause?.error || t('auditLog.detail.loadError')
  } finally { loading.value = false }
})
</script>

<style scoped>
.al-sec { padding: 16px 18px; margin-bottom: 12px; }
.al-sec h2 { margin: 0 0 12px; font-size: 15px; font-weight: 700; display: flex; flex-wrap: wrap; gap: 8px; align-items: baseline; }
.al-sec h2 span { font-size: 12px; font-weight: 500; }
.al-state { padding: 32px 18px; text-align: center; font-size: 14px; color: var(--text-muted); display: flex; gap: 8px; justify-content: center; align-items: center; }
.al-state--err { color: var(--danger); }
.al-grid { display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); }
.al-f { display: grid; gap: 3px; min-width: 0; padding: 10px 12px; border-radius: 10px; background: var(--surface-muted); }
.al-f--wide { grid-column: 1 / -1; }
.al-f > span { font-size: 12px; color: var(--text-muted); }
.al-f b { font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.al-f small { font-size: 12px; color: var(--text-muted); overflow-wrap: anywhere; }
.al-f code { font-size: 12px; overflow-wrap: anywhere; }
.al-table-wrap { overflow-x: auto; border: 1px solid var(--border); border-radius: 10px; }
.al-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.al-table th { text-align: left; padding: 8px 12px; font-size: 12px; color: var(--text-muted); background: var(--surface-muted); border-bottom: 1px solid var(--border); }
.al-table td { padding: 8px 12px; border-bottom: 1px solid var(--border); vertical-align: top; }
.al-table tr:last-child td { border-bottom: 0; }
.al-table td:first-child { width: 28%; }
.al-table td:first-child small { display: block; color: var(--text-muted); }
.al-val { display: inline-block; max-width: 100%; padding: 2px 6px; border-radius: 6px; font-family: ui-monospace, monospace; font-size: 12px; white-space: pre-wrap; overflow-wrap: anywhere; }
.al-old .al-val { background: var(--danger-soft, #fee2e2); color: var(--danger, #b91c1c); text-decoration: line-through; text-decoration-color: color-mix(in srgb, currentColor 40%, transparent); }
.al-new .al-val { background: var(--success-soft, #dcfce7); color: var(--success, #15803d); }
.al-none { margin: 0; font-size: 13px; }
.al-missing { font-size: 12px; font-style: italic; }
.al-tech summary { cursor: pointer; font-size: 14px; font-weight: 600; margin-bottom: 4px; }
.al-tech[open] summary { margin-bottom: 12px; }
.al-raw { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); margin-top: 12px; }
.al-raw h3 { margin: 0 0 6px; font-size: 12px; color: var(--text-muted); }
.al-raw pre { margin: 0; max-height: 320px; overflow: auto; padding: 12px; border-radius: 10px; background: #0f172a; color: #e2e8f0; font-size: 12px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
