<template>
  <article class="bg-(--surface) border border-(--border) rounded-[14px] overflow-hidden flex flex-col min-w-0 h-fit self-start p-[20px]">
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <h3 class="text-base font-bold text-(--text) leading-6 truncate">{{ jobType || t('shared.assignment.job') }}</h3>
        <p class="text-sm font-bold text-(--text) leading-6">{{ date || '—' }}</p>
        <p class="text-sm text-(--text-muted) leading-6 truncate">{{ sensusRef }}</p>
      </div>
      <img :src="iconSrc" :alt="t('shared.assignment.iconOf', { name: jobType || t('shared.assignment.jobLower') })" class="w-[46px] h-[46px] shrink-0" />
    </div>

    <div class="flex flex-col gap-2 mt-4">
      <div class="flex flex-col gap-2">
        <p class="text-xs text-(--text-muted) leading-4 m-0">{{ t('shared.assignment.status') }}</p>
        <span v-if="statusMeta" :class="statusMeta.className">{{ statusMeta.label }}</span>
      </div>

      <div class="flex flex-col gap-2 mt-3">
        <p class="text-xs text-(--text-muted) leading-4 m-0">{{ t('shared.assignment.plot') }}</p>
        <div class="flex flex-wrap gap-2">
        <span v-for="(block, index) in visibleBlocks" :key="index" class="bg-(--surface-muted) text-(--text) rounded-xl px-2 py-1 text-xs leading-4 font-medium tracking-[0.4px]">
          {{ block }}
        </span>
        <span v-if="hiddenCount" class="bg-(--status-wip-bg) text-(--status-wip-text) rounded-xl px-2 py-1 text-xs leading-4 font-medium tracking-[0.4px]">{{ t('shared.assignment.more', { n: hiddenCount }) }}</span>
        </div>
      </div>
    </div>

    <div v-if="photo && showPhoto" class="pb-3 mt-auto">
      <div class="relative h-28 rounded-lg overflow-hidden bg-(--surface-muted)">
        <ProtectedImage :src="photo" :alt="t('shared.assignment.photo')" container-class="w-full h-full" image-class="w-full h-full object-cover" />
        <span v-if="extraPhotos > 0" class="absolute top-2 right-2 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded">{{ t('shared.assignment.morePhotos', { n: extraPhotos }) }}</span>
      </div>
    </div>

    <div class="mt-4">
      <div class="flex flex-wrap gap-3">
        <button type="button" class="basis-[140px] grow min-w-0 h-10 inline-flex items-center justify-center whitespace-nowrap text-sm leading-5 font-medium p-2.5 rounded-3xl border border-(--border-strong) bg-transparent text-(--text-muted) hover:bg-(--surface-muted) transition-colors cursor-pointer" @click="$emit('view-detail')">
          {{ t('shared.assignment.viewDetail') }}
        </button>
        <button v-if="showAddToPlan" type="button" class="basis-[190px] grow min-w-0 h-10 inline-flex items-center justify-center whitespace-nowrap text-xs leading-none font-semibold px-3 rounded-full bg-(--text) text-(--surface) hover:opacity-80 transition-opacity cursor-pointer" @click="$emit('add-to-plan')">
          +&nbsp; {{ t('shared.assignment.addToPlan') }}
        </button>
      </div>
    </div>
  </article>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import cleaningIcon from '@/assets/icons/pembersihan.svg'
import fertilizeIcon from '@/assets/icons/pemupukan.svg'
import harvestIcon from '@/assets/icons/panen.svg'
import ProtectedImage from './ProtectedImage.vue'

const props = defineProps({
  jobType: { type: String, default: '' },
  groupOfWork: { type: String, default: '' },
  date: { type: String, default: '' },
  sensusRef: { type: String, default: '' },
  blocks: { type: Array, default: () => [] },
  photo: { type: String, default: '' },
  extraPhotos: { type: Number, default: 0 },
  maxVisible: { type: Number, default: 7 },
  showAddToPlan: { type: Boolean, default: true },
  progressStatus: { type: String, default: '' },
  showPhoto: { type: Boolean, default: true }
})

defineEmits(['view-detail', 'add-to-plan'])
const { t } = useI18n()

const typeKey = computed(() => `${props.groupOfWork} ${props.jobType}`.toLowerCase())
const iconSrc = computed(() => {
  if (typeKey.value.includes('panen') || typeKey.value.includes('harvest')) return harvestIcon
  if (typeKey.value.includes('pemupukan') || typeKey.value.includes('pupuk') || typeKey.value.includes('fertiliz')) return fertilizeIcon
  return cleaningIcon
})
const visibleBlocks = computed(() => props.blocks.slice(0, props.maxVisible))
const hiddenCount = computed(() => Math.max(0, props.blocks.length - props.maxVisible))
const statusMeta = computed(() => {
  const status = String(props.progressStatus || '').toLowerCase()
  const statuses = {
    wip: { label: t('shared.assignment.statusWip'), className: 'self-start bg-(--status-wip-bg) text-(--status-wip-text) rounded-xl px-2 py-1 text-xs leading-4' },
    submitted: { label: t('shared.assignment.statusPlan'), className: 'self-start bg-(--status-plan-bg) text-(--status-plan-text) rounded-xl px-2 py-1 text-xs leading-4' },
    planned: { label: t('shared.assignment.statusPlan'), className: 'self-start bg-(--status-plan-bg) text-(--status-plan-text) rounded-xl px-2 py-1 text-xs leading-4' },
    overtime: { label: t('shared.assignment.statusOvertime'), className: 'self-start bg-(--status-overtime-bg) text-(--status-overtime-text) rounded-xl px-2 py-1 text-xs leading-4' },
    done: { label: t('shared.assignment.statusDone'), className: 'self-start bg-(--status-done-bg) text-(--status-done-text) rounded-xl px-2 py-1 text-xs leading-4' },
    // Rincian sensus yang belum punya rencana.
    draft: { label: t('shared.assignment.statusOpen'), className: 'self-start bg-orange-50 text-orange-700 border border-orange-200 rounded-xl px-2 py-1 text-xs leading-4' },
    open: { label: t('shared.assignment.statusOpen'), className: 'self-start bg-orange-50 text-orange-700 border border-orange-200 rounded-xl px-2 py-1 text-xs leading-4' }
  }
  return statuses[status] || null
})
</script>
