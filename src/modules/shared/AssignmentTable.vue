<template>
  <div class="st-wrap">
    <table class="st" style="min-width: 900px">
      <thead>
        <tr>
          <th v-for="h in headings" :key="h.key" :class="{ 'st-col-action': h.key === 'colAction', 'st-num': h.key === 'colWorkers' }">{{ h.label }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="item in items" :key="`${item.id}-${item.detailId || 'none'}`"
          class="st-row" tabindex="0"
          @click="$emit('view-detail', item)" @keydown.enter.self="$emit('view-detail', item)"
        >
          <td><span class="st-job" :class="`st-job--${jobTone(groupName(item) + ' ' + (item.jobType || ''))}`">{{ item.jobType || '—' }}</span></td>
          <td><span class="st-id">{{ item.sensusId || '—' }}</span></td>
          <td class="st-muted-cell">{{ groupName(item) || '—' }}</td>
          <td>
            <div class="st-chips">
              <span v-for="(b, idx) in (item.blocks || []).slice(0, 3)" :key="idx" class="st-block">{{ b }}</span>
              <span v-if="(item.blocks || []).length > 3" class="st-block st-block--more" :title="item.blocks.slice(3).join(', ')">+{{ item.blocks.length - 3 }}</span>
              <span v-if="!(item.blocks || []).length" class="st-muted">—</span>
            </div>
          </td>
          <td class="whitespace-nowrap"><span class="st-date">{{ item.startDateFormatted || item.sensusDateFormatted || '—' }}</span></td>
          <td class="st-num">
            <span class="st-count" :class="{ 'is-zero': !(item.labors?.length) }">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>
              {{ item.labors?.length || 0 }}
            </span>
          </td>
          <td><span class="st-status" :class="`st-status--${statusTone(item.status)}`">{{ statusLabel(item.status) }}</span></td>
          <td class="st-col-action">
            <div class="st-actions">
              <TaskChatButton :item="item" :label="`${item.jobType || ''} ${item.sensusId || ''}`.trim()" />
              <button type="button" class="st-icon-btn" :title="t('shared.assignment.view')"
                :aria-label="t('shared.assignment.viewAria', { name: item.jobType || '', id: item.sensusId || '' })"
                @click.stop="$emit('view-detail', item)">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0" /><circle cx="12" cy="12" r="3" /></svg>
              </button>
            </div>
          </td>
        </tr>
        <tr v-if="items.length === 0">
          <td colspan="8"><div class="st-empty"><strong>{{ t('shared.assignment.noData') }}</strong></div></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import './dataTable.css'
import { statusTone, jobTone } from './dataTable'
import TaskChatButton from '../chat/components/TaskChatButton.vue'

const { t } = useI18n()
const props = defineProps({
  items: { type: Array, default: () => [] },
  taskType: { type: String, default: '' }
})

defineEmits(['view-detail'])

const headings = computed(() => ['colTask', 'colSensusId', 'colTaskType', 'colBlocks', 'colSensusDate', 'colWorkers', 'colStatus', 'colAction']
  .map((key) => ({ key, label: t(`shared.assignment.${key}`) })))

const groupName = (item) => item.groupOfWork || props.taskType || ''

function statusLabel(status) {
  const map = {
    draft: t('shared.assignment.statusDraft'),
    wip: t('shared.assignment.statusWip'),
    done: t('shared.assignment.statusDone'),
    submitted: t('shared.assignment.statusSubmitted'),
    in_progress: t('shared.assignment.statusWip'),
    // Status sensus (bukan rencana): sama dengan label di halaman Sensus.
    open: t('sensus.status.open')
  }
  return map[status] || status || '—'
}
</script>

<style scoped>
.st-muted-cell { color: var(--text-muted); font-size: 13px; }
.st-num { text-align: center; }
.st-count {
  display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 999px;
  font-size: 12px; font-weight: 700; font-variant-numeric: tabular-nums;
  background: color-mix(in srgb, var(--brand) 10%, var(--surface)); color: var(--brand);
}
.st-count.is-zero { background: var(--surface-muted); color: var(--text-muted); }
.st-count svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
</style>
