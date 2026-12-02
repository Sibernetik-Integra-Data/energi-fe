<template>
  <div class="cm" :class="`cm--${kind}`">
    <template v-if="url">
      <a v-if="kind === 'image'" :href="url" target="_blank" rel="noopener" class="cm__img-link">
        <img :src="url" :alt="alt" class="cm__img" />
      </a>
      <audio v-else controls preload="metadata" :src="url" class="cm__audio"></audio>
    </template>
    <span v-else-if="failed" class="cm__state">{{ t('chat.mediaFailed') }}</span>
    <span v-else class="cm__state cm__state--loading" :class="{ 'cm__ph': kind === 'image' }">{{ t('chat.loading') }}</span>
  </div>
</template>

<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { mediaBlob } from '../api'

const props = defineProps({
  path: { type: String, required: true },
  kind: { type: String, default: 'image' },
  mime: { type: String, default: '' },
  alt: { type: String, default: '' },
  // Foto lokal yang sedang dikirim (object URL) dipakai langsung.
  localUrl: { type: String, default: '' }
})

const { t } = useI18n()
const url = ref('')
const failed = ref(false)
let owned = ''

function release() {
  if (owned) URL.revokeObjectURL(owned)
  owned = ''
}

async function load() {
  release()
  failed.value = false
  url.value = props.localUrl || ''
  if (url.value || !props.path) return
  try {
    let blob = await mediaBlob(props.path)
    // Server bisa mengirim application/octet-stream; beri tipe agar <audio> mau memutar.
    if (props.mime && blob.type !== props.mime) blob = new Blob([blob], { type: props.mime })
    owned = URL.createObjectURL(blob)
    url.value = owned
  } catch (e) {
    console.warn('[chat] lampiran gagal dimuat', e)
    failed.value = true
  }
}

watch(() => [props.path, props.localUrl], load, { immediate: true })
onBeforeUnmount(release)
</script>

<style scoped>
.cm__img-link { display: block; }
.cm__img { display: block; max-width: 260px; max-height: 220px; border-radius: 10px; object-fit: cover; }
.cm__audio { width: 240px; max-width: 100%; height: 36px; }
.cm__state { display: inline-block; font-size: 12.5px; color: var(--text-muted); padding: 6px 0; }
.cm__ph { width: 220px; height: 140px; border-radius: 10px; background: var(--surface-muted); display: grid; place-items: center; }
</style>
