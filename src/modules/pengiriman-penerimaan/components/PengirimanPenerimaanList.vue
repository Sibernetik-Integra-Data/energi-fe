<template>
    <div class="flex flex-col">
        <div v-if="loading" class="flex justify-center items-center py-20 text-sm text-(--text-muted)">
            <span class="animate-pulse">{{ t('shipping.list.loading') }}</span>
        </div>

        <div v-else class="flex flex-1 flex-col">
            <div class="st-wrap">
                <table class="st" style="min-width: 1080px">
                    <thead>
                        <tr>
                            <th>{{ t('shipping.list.tripId') }}</th>
                            <th>{{ t('shipping.list.shippedDate') }}</th>
                            <th>{{ t('shipping.fields.origin') }}</th>
                            <th>{{ t('shipping.fields.destination') }}</th>
                            <th class="st-right">{{ t('shipping.list.shipped') }}</th>
                            <th>{{ t('shipping.list.status') }}</th>
                            <th>{{ t('shipping.fields.receiptNo') }}</th>
                            <th>{{ t('shipping.fields.receivedDate') }}</th>
                            <th class="st-right">{{ t('shipping.list.received') }}</th>
                            <th class="st-col-action">{{ t('shipping.list.action') }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="item in items" :key="item.id" class="st-row" tabindex="0"
                            @click="$emit('view', item)" @keydown.enter.self="$emit('view', item)">
                            <td><span class="st-id">#{{ item.id ?? '-' }}</span></td>
                            <td class="whitespace-nowrap"><span class="st-date">{{ item.startTime || '—' }}</span></td>
                            <td>{{ item.originName || '—' }}</td>
                            <td>
                                <div class="sp-route">
                                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>
                                    <span>{{ item.destinationName || '—' }}</span>
                                </div>
                            </td>
                            <td class="st-right whitespace-nowrap sp-qty">{{ item.volumeLabel }}</td>
                            <td><span class="st-status" :class="item.received ? 'st-status--done' : 'st-status--wip'">{{ item.statusLabel }}</span></td>
                            <td><span :class="isEmpty(item.receiptNo) ? 'st-muted' : 'st-id sp-receipt'">{{ isEmpty(item.receiptNo) ? '—' : item.receiptNo }}</span></td>
                            <td class="whitespace-nowrap"><span :class="isEmpty(item.receivedDate) ? 'st-muted' : ''">{{ isEmpty(item.receivedDate) ? '—' : item.receivedDate }}</span></td>
                            <td class="st-right whitespace-nowrap sp-qty"><span :class="isEmpty(item.receivedLabel) ? 'st-muted' : ''">{{ isEmpty(item.receivedLabel) ? '—' : item.receivedLabel }}</span></td>
                            <td class="st-col-action">
                                <div class="st-actions">
                                    <button type="button" class="st-icon-btn" :title="t('shipping.list.view')"
                                        :aria-label="t('shipping.list.viewAria', { id: item.id ?? '' })"
                                        @click.stop="$emit('view', item)">
                                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0" /><circle cx="12" cy="12" r="3" /></svg>
                                    </button>
                                </div>
                            </td>
                        </tr>
                        <tr v-if="items.length === 0">
                            <td colspan="10"><div class="st-empty"><strong>{{ t('shipping.list.empty') }}</strong></div></td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <ListPagination
                :total-items="totalItems"
                :current-page="currentPage"
                :page-size="pageSize"
                :total-pages="totalPages"
                :visible-pages="visiblePages"
                @update:current-page="$emit('update:currentPage', $event)"
                @update:page-size="$emit('update:pageSize', $event)"
            />
        </div>
    </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import { ListPagination } from '../../shared/pagination'
import '../../shared/dataTable.css'

const { t } = useI18n()

defineProps({
    items: { type: Array, default: () => [] },
    loading: { type: Boolean, default: false },
    totalItems: { type: Number, default: 0 },
    currentPage: { type: Number, default: 1 },
    pageSize: { type: Number, default: 10 },
    totalPages: { type: Number, default: 1 },
    visiblePages: { type: Array, default: () => [] }
})

defineEmits(['view', 'update:currentPage', 'update:pageSize'])

// Model memakai '-' untuk penerimaan yang belum ada.
const isEmpty = (v) => v === null || v === undefined || v === '' || v === '-'
</script>

<style scoped>
.st-right { text-align: right; }
.sp-qty { font-weight: 600; font-variant-numeric: tabular-nums; }
.sp-route { display: flex; align-items: center; gap: 8px; }
.sp-route svg { flex: none; width: 14px; height: 14px; fill: none; stroke: var(--text-soft, var(--text-muted)); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.sp-receipt { font-weight: 600; color: var(--text-muted); }
</style>
