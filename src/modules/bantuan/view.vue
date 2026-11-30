<template>
  <div class="flex h-screen bg-(--bg) text-(--text) max-[920px]:flex-col">
    <BaseSidebar :items="navigation" :user="user" />
    <div class="flex min-w-0 flex-1 flex-col overflow-hidden">
      <BaseHeader :eyebrow="t('bantuan.eyebrow')" :title="t('bantuan.title')" :notifications="0" :user="user" :on-logout="logoutFromKeycloak" />
      <main class="min-w-0 flex-1 overflow-y-auto bg-(--surface-muted) p-6 max-[920px]:p-4">
        <!-- Hero: judul, cari, jumlah -->
        <section class="hc-hero">
          <div class="hc-hero__text">
            <p class="hc-eyebrow">{{ t('bantuan.eyebrow') }}</p>
            <h1>{{ t('bantuan.heroTitle') }}</h1>
            <p class="hc-muted">{{ t('bantuan.subtitle') }}</p>
          </div>
          <label class="hc-search">
            <span class="sr-only">{{ t('bantuan.searchLabel') }}</span>
            <MdIcon name="search" :size="18" />
            <input v-model="query" type="search" :placeholder="t('bantuan.searchPlaceholder')" />
            <button v-if="query" type="button" class="hc-search__clear" :aria-label="t('bantuan.clearSearch')" @click="query = ''"><MdIcon name="x" :size="16" /></button>
          </label>
          <p v-if="!loading && !error" class="hc-hero__count">{{ t('bantuan.count', { n: pages.length, c: categories.length }) }}</p>
        </section>

        <p v-if="loading" class="hc-state">{{ t('bantuan.loading') }}</p>
        <p v-else-if="error" class="hc-state">{{ t('bantuan.loadError') }}</p>
        <p v-else-if="!pages.length" class="hc-state">{{ t('bantuan.empty') }}</p>

        <template v-else>
          <!-- Pintasan: mulai di sini + yang baru (hanya tanpa pencarian/saringan) -->
          <section v-if="!query && !activeCat && featured.length" class="hc-featured" :aria-label="t('bantuan.featured')">
            <RouterLink v-for="(f, i) in featured" :key="f.page.slug" :to="`/bantuan/${f.page.slug}`" class="hc-feature" :class="`hc-feature--${i}`">
              <span class="hc-feature__icon"><MdIcon :name="f.icon" :size="22" /></span>
              <span class="hc-feature__tag">{{ f.tag }}</span>
              <strong>{{ f.page.title }}</strong>
              <span class="hc-feature__sum">{{ f.page.summary }}</span>
              <span class="hc-feature__go">{{ t('bantuan.read') }} →</span>
            </RouterLink>
          </section>

          <!-- Chip kategori -->
          <nav class="hc-chips" :aria-label="t('bantuan.categories')">
            <button type="button" class="hc-chip" :aria-pressed="String(!activeCat)" @click="activeCat = ''">
              {{ t('bantuan.allCategories') }} <span>{{ pages.length }}</span>
            </button>
            <button v-for="c in categories" :key="c.name" type="button" class="hc-chip" :style="{ '--c': c.color }"
              :aria-pressed="String(activeCat === c.name)" @click="activeCat = activeCat === c.name ? '' : c.name">
              <MdIcon :name="c.icon" :size="14" />{{ c.name }} <span>{{ c.count }}</span>
            </button>
          </nav>

          <p v-if="!groups.length" class="hc-state">{{ t('bantuan.noMatch') }}</p>

          <section v-for="group in groups" :key="group.name" class="hc-group" :style="{ '--c': group.color }">
            <header class="hc-group__head">
              <span class="hc-group__icon"><MdIcon :name="group.icon" :size="18" /></span>
              <h2>{{ group.name }}</h2>
              <span class="hc-muted">{{ t('bantuan.articles', { n: group.pages.length }, group.pages.length) }}</span>
            </header>
            <div class="hc-grid">
              <RouterLink v-for="page in group.pages" :key="page.slug" :to="`/bantuan/${page.slug}`" class="hc-card">
                <span class="hc-card__body">
                  <strong>{{ page.title }}</strong>
                  <span v-if="page.summary" class="hc-card__sum">{{ page.summary }}</span>
                </span>
                <span class="hc-card__arrow" aria-hidden="true">→</span>
              </RouterLink>
            </div>
          </section>

          <RouterLink v-if="faq" :to="`/bantuan/${faq.slug}`" class="hc-more">
            <span class="hc-more__icon"><MdIcon name="info" :size="20" /></span>
            <span><strong>{{ t('bantuan.moreTitle') }}</strong><span class="hc-muted">{{ t('bantuan.moreText') }}</span></span>
            <span aria-hidden="true">→</span>
          </RouterLink>
        </template>
      </main>
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import { computed, onMounted, ref } from 'vue'
import BaseHeader from '../shared/header'
import BaseSidebar from '../shared/sidebar'
import { MdIcon } from '../shared/masterdata-ui'
import { logoutFromKeycloak, profileToUser, getAuthenticatedUser } from '../../auth/keycloak'
import { useAppStore } from '../../stores'
import { navigation as sharedNavigation } from '../shared/navigation'
import { fetchHelpPages } from './api'
import { onLocaleChange } from '../../i18n'

const { t } = useI18n()
const appStore = useAppStore()
const user = computed(() => profileToUser(appStore.profile) || getAuthenticatedUser())
const navigation = sharedNavigation

// Urutan, ikon dan warna kategori. Nama kategori diterjemahkan di CMS, jadi kategori
// dikenali dari artikel penandanya (slug sama di semua bahasa).
const CATEGORY_ANCHORS = [
  { slug: 'mulai-memakai-kebun-energi', icon: 'star', color: '#e07b39' },
  { slug: 'membuat-membaca-rencana', icon: 'calendar', color: '#3e95cd' },
  { slug: 'penugasan-laporan-pekerja', icon: 'users', color: '#3cba9f' },
  { slug: 'pengiriman-penerimaan-panen', icon: 'truck', color: '#8e5ea2' },
  { slug: 'membaca-rincian-upah', icon: 'layers', color: '#c99a2e' },
  { slug: 'data-master-dasar', icon: 'database', color: '#5b8c5a' },
  { slug: 'masuk-keluar-bahasa-tema', icon: 'user', color: '#6b7a99' },
  { slug: 'data-tidak-muncul', icon: 'alert', color: '#c45850' },
  { slug: 'tanya-jawab', icon: 'bookmark', color: '#7a7a7a' },
]
const FEATURED = [
  { slug: 'mulai-memakai-kebun-energi', icon: 'star', tag: 'bantuan.tagStart' },
  { slug: 'alur-kerja-kebun', icon: 'layers', tag: 'bantuan.tagFlow' },
  { slug: 'catatan-rilis', icon: 'clock', tag: 'bantuan.tagNew' },
]

const pages = ref([])
const loading = ref(true)
const error = ref(false)
const query = ref('')
const activeCat = ref('')

const bySlug = computed(() => new Map(pages.value.map((p) => [p.slug, p])))
const categories = computed(() => {
  const meta = new Map()
  CATEGORY_ANCHORS.forEach((a, rank) => {
    const cat = bySlug.value.get(a.slug)?.category
    if (cat && !meta.has(cat)) meta.set(cat, { rank, icon: a.icon, color: a.color })
  })
  const counts = new Map()
  for (const p of pages.value) {
    const name = p.category || t('bantuan.generalCategory')
    counts.set(name, (counts.get(name) || 0) + 1)
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count, ...(meta.get(name) || { rank: 99, icon: 'list', color: '#7a7a7a' }) }))
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name))
})

const groups = computed(() => {
  const needle = query.value.trim().toLowerCase()
  return categories.value
    .filter((c) => !activeCat.value || c.name === activeCat.value)
    .map((c) => ({
      ...c,
      pages: pages.value
        .filter((p) => (p.category || t('bantuan.generalCategory')) === c.name)
        .filter((p) => !needle || `${p.title} ${p.summary} ${p.category}`.toLowerCase().includes(needle)),
    }))
    .filter((g) => g.pages.length)
})

const featured = computed(() => FEATURED
  .map((f) => ({ ...f, tag: t(f.tag), page: bySlug.value.get(f.slug) }))
  .filter((f) => f.page))
const faq = computed(() => bySlug.value.get('tanya-jawab'))

let loadId = 0
async function loadPages() {
  const id = ++loadId
  try {
    const result = await fetchHelpPages()
    if (id !== loadId) return
    pages.value = result
    activeCat.value = ''
    error.value = false
  } catch {
    if (id === loadId) error.value = true
  } finally {
    if (id === loadId) loading.value = false
  }
}

onMounted(loadPages)
// Language switch: reload the list in the new language (current list stays until then).
onLocaleChange(loadPages)
</script>

<style scoped>
.hc-muted { color: var(--text-muted); }
.hc-eyebrow { margin: 0; color: var(--brand); font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
.hc-hero {
  position: relative; overflow: hidden; margin-bottom: 20px; padding: 28px 28px 22px; border: 1px solid var(--border); border-radius: 20px;
  background: radial-gradient(120% 140% at 100% 0%, color-mix(in srgb, var(--brand) 16%, transparent) 0%, transparent 55%), var(--surface);
}
.hc-hero h1 { margin: 4px 0 6px; font-size: 28px; line-height: 1.2; }
.hc-hero__text p.hc-muted { margin: 0; font-size: 14px; }
.hc-hero__count { margin: 10px 2px 0; font-size: 12px; color: var(--text-soft, var(--text-muted)); }
.hc-search { position: relative; display: flex; align-items: center; max-width: 620px; margin-top: 18px; }
.hc-search > :deep(svg) { position: absolute; left: 16px; color: var(--text-muted); pointer-events: none; }
.hc-search input {
  width: 100%; height: 50px; padding: 0 44px 0 46px; border: 1px solid var(--border-strong, var(--border)); border-radius: 14px;
  background: var(--surface); color: var(--text); font: inherit; font-size: 15px; box-shadow: 0 6px 20px rgb(0 0 0 / .05);
}
.hc-search input:focus { outline: none; border-color: var(--brand); box-shadow: var(--focus-ring, 0 0 0 3px color-mix(in srgb, var(--brand) 25%, transparent)); }
.hc-search input::-webkit-search-cancel-button { display: none; -webkit-appearance: none; }
.hc-search__clear { position: absolute; right: 10px; display: grid; place-items: center; width: 30px; height: 30px; border: 0; border-radius: 8px; background: transparent; color: var(--text-muted); cursor: pointer; }
.hc-search__clear:hover { background: var(--surface-muted); }

.hc-state { padding: 16px; border: 1px solid var(--border); border-radius: 14px; background: var(--surface); color: var(--text-muted); font-size: 14px; }

.hc-featured { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; margin-bottom: 20px; }
@media (max-width: 1000px) { .hc-featured { grid-template-columns: 1fr; } }
.hc-feature {
  --f: #e07b39; display: flex; flex-direction: column; gap: 6px; padding: 18px; border: 1px solid color-mix(in srgb, var(--f) 30%, var(--border));
  border-radius: 18px; color: var(--text); text-decoration: none; transition: transform .15s, box-shadow .15s;
  background: linear-gradient(160deg, color-mix(in srgb, var(--f) 14%, var(--surface)) 0%, var(--surface) 70%);
}
.hc-feature--1 { --f: #3e95cd; }
.hc-feature--2 { --f: #3cba9f; }
.hc-feature:hover { transform: translateY(-2px); box-shadow: 0 10px 24px rgb(0 0 0 / .08); }
.hc-feature__icon { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 12px; background: var(--f); color: #fff; }
.hc-feature__tag { margin-top: 6px; color: var(--f); font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
.hc-feature strong { font-size: 16px; line-height: 1.3; }
.hc-feature__sum { color: var(--text-muted); font-size: 13px; line-height: 1.5; }
.hc-feature__go { margin-top: auto; padding-top: 6px; color: var(--f); font-size: 13px; font-weight: 600; }

.hc-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }
.hc-chip {
  --c: var(--brand); display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px; border: 1px solid var(--border);
  border-radius: 999px; background: var(--surface); color: var(--text); font: inherit; font-size: 13px; font-weight: 500; cursor: pointer;
}
.hc-chip :deep(svg) { color: var(--c); }
.hc-chip span { min-width: 20px; padding: 0 6px; border-radius: 999px; background: var(--surface-muted); color: var(--text-muted); font-size: 11px; font-weight: 700; text-align: center; }
.hc-chip:hover { border-color: var(--c); }
.hc-chip[aria-pressed='true'] { border-color: var(--c); background: color-mix(in srgb, var(--c) 14%, var(--surface)); }

.hc-group { margin-bottom: 22px; }
.hc-group__head { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.hc-group__head h2 { margin: 0; font-size: 16px; }
.hc-group__head .hc-muted { font-size: 12px; }
.hc-group__icon { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 10px; background: color-mix(in srgb, var(--c) 16%, transparent); color: var(--c); }
.hc-grid { display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); }
.hc-card {
  display: flex; align-items: flex-start; gap: 12px; padding: 14px 16px; border: 1px solid var(--border); border-left: 4px solid var(--c);
  border-radius: 14px; background: var(--surface); color: var(--text); text-decoration: none; transition: border-color .15s, box-shadow .15s;
}
.hc-card:hover { border-color: var(--c); box-shadow: 0 6px 18px rgb(0 0 0 / .06); }
.hc-card:hover .hc-card__arrow { transform: translateX(3px); color: var(--c); }
.hc-card__body { display: flex; flex: 1; flex-direction: column; gap: 4px; min-width: 0; }
.hc-card strong { font-size: 14.5px; line-height: 1.35; }
.hc-card__sum { color: var(--text-muted); font-size: 13px; line-height: 1.5; }
.hc-card__arrow { color: var(--text-muted); transition: transform .15s, color .15s; }

.hc-more {
  display: flex; align-items: center; gap: 14px; margin-top: 8px; padding: 16px 18px; border: 1px dashed var(--border-strong, var(--border));
  border-radius: 16px; background: var(--surface); color: var(--text); text-decoration: none;
}
.hc-more:hover { border-color: var(--brand); }
.hc-more > span:nth-child(2) { display: flex; flex: 1; flex-direction: column; gap: 2px; font-size: 13px; }
.hc-more strong { font-size: 14px; }
.hc-more__icon { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; background: color-mix(in srgb, var(--brand) 14%, transparent); color: var(--brand); }
</style>
