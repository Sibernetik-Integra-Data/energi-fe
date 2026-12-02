<template>
  <Teleport to="body">
    <div v-if="mobileNavOpen" class="app-sidebar-backdrop" aria-hidden="true" @click="closeMobileNav"></div>
  </Teleport>
  <aside id="app-sidebar" :class="[
    'app-sidebar',
    mobileNavOpen ? 'is-open' : '',
    'relative flex flex-col h-screen top-0 shrink-0 border-r border-(--border) bg-(--surface) transition-[width] duration-200 ease-in-out',
    isCollapsed ? 'w-17' : 'w-65',
  ]" @keydown.esc="closeMobileNav">
    <!-- Brand / Logo -->
    <div :class="[
      'flex items-center border-b border-(--border) h-15 shrink-0',
      isCollapsed ? 'justify-center px-3' : 'gap-3 px-4',
    ]">
      <!-- Logo from the CMS (Theme Setting); falls back to the built-in mark,
           also when the uploaded file cannot be loaded. -->
      <div v-if="showCmsLogo" class="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl">
        <img :src="cmsBrand.logoUrl" :alt="cmsBrand.logoAlt || `${shownBrandLabel} ${shownBrandTitle}`"
          :class="['h-full w-full object-contain', showCmsDarkLogo ? 'brand-logo-light' : '']"
          @error="markLogoFailed(cmsBrand.logoUrl)" />
        <img v-if="showCmsDarkLogo" :src="cmsBrand.logoDarkUrl" alt=""
          class="brand-logo-dark h-full w-full object-contain"
          @error="markLogoFailed(cmsBrand.logoDarkUrl)" />
      </div>
      <div v-else aria-hidden="true"
        class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-linear-to-br from-(--brand) to-[color-mix(in_srgb,var(--brand)_80%,white)] text-white shadow-[0_8px_20px_color-mix(in_srgb,var(--brand)_22%,transparent)] ring-1 ring-white/30">
        <BaseIcon :name="brandIcon" :size="brandIconSize" class="justify-center items-center" />
      </div>

      <div v-show="!isCollapsed" class="flex items-baseline gap-1 min-w-0 overflow-hidden">
        <span class="text-[13px] font-bold uppercase tracking-[0.18em] text-(--text-soft) whitespace-nowrap">
          {{ shownBrandLabel }}
        </span>
        <span class="truncate text-[18px] font-extrabold leading-tight tracking-[-0.02em] text-(--text)">
          {{ shownBrandTitle }}
        </span>
      </div>
    </div>

    <!-- Nav (scrollable) -->
    <nav class="flex min-h-0 flex-1 flex-col gap-0.5 overflow-x-hidden overflow-y-auto px-3 py-3"
      :aria-label="navLabel || t('sidebar.mainNav')">
      <div v-for="item in visibleItems" :key="getItemKey(item)">
        <!-- Group item with children -->
        <template v-if="hasChildren(item)">
          <div class="flex w-full items-center">
            <button type="button" :class="[
              'sidebar-item-button',
              'group relative flex min-w-0 flex-1 items-center appearance-none border-0 bg-transparent text-left outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-(--brand) min-h-10 rounded-[10px] px-3 py-1.5 cursor-pointer',
              'text-(--text-muted) hover:bg-black/4 hover:text-(--text)',
              isItemActive(item) ? 'is-active' : '',
            ]" :title="isCollapsed ? labelOf(item) : ''" @click="onNavigate(item)">
              <span v-if="isItemActive(item)" aria-hidden="true"
                class="absolute left-0 top-2 bottom-2 w-0.75 rounded-full bg-(--brand)"></span>

              <span :class="['flex min-w-0 flex-1 items-center gap-2', isCollapsed ? 'justify-center' : '']">
                <span class="sidebar-icon grid h-7 w-7 shrink-0 place-items-center text-current">
                  <SidebarEmojiIcon :item="item" :size="22" :active="isItemActive(item)" :just-on="isJustSelected(item)" />
                </span>
                <span v-show="!isCollapsed"
                  class="flex-1 truncate text-[15px] font-semibold leading-snug tracking-[-0.01em] text-current">{{
                  labelOf(item) }}</span>
              </span>

              <span v-if="item.badge && !isCollapsed"
                class="ml-auto inline-grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">{{
                item.badge }}</span>
            </button>

            <button v-if="!isCollapsed" type="button"
              class="group ml-0.5 inline-grid h-9 w-9 shrink-0 place-items-center rounded-lg border-0 bg-transparent text-(--text-muted) outline-none transition-colors hover:bg-black/4 hover:text-(--text) focus-visible:ring-2 focus-visible:ring-(--brand) cursor-pointer"
              :aria-label="isExpanded(item) ? t('sidebar.closeGroup', { label: labelOf(item) }) : t('sidebar.openGroup', { label: labelOf(item) })"
              :aria-expanded="isExpanded(item)" @click="toggleGroup(item)">
              <span
                :class="['inline-grid h-5 w-5 place-items-center transition-transform duration-150', isExpanded(item) ? 'rotate-180' : 'rotate-0']">
                <BaseIcon name="chevron-down" :size="14" />
              </span>
            </button>
          </div>

          <!-- Sub-items -->
          <div v-if="isExpanded(item) && !isCollapsed"
            :class="['mb-1 mt-0.5 flex flex-col border-l border-black/8', item.children.some(hasChildren) ? 'ml-5 pl-1' : 'ml-9.5 pl-2']">
            <template v-for="child in item.children" :key="getItemKey(child)">
            <!-- Sub-kelompok (tingkat ketiga), mis. kelompok Data Master -->
            <template v-if="hasChildren(child)">
              <button type="button" :class="[
                'sidebar-item-button sidebar-subgroup',
                'group relative flex w-full appearance-none items-center gap-2 border-0 bg-transparent text-left outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-(--brand) min-h-8.5 rounded-lg px-3 py-1 cursor-pointer',
                isItemActive(child) ? 'text-(--text)' : 'text-(--text-muted) hover:bg-black/4 hover:text-(--text)',
              ]" :aria-expanded="isExpanded(child)"
                :aria-label="isExpanded(child) ? t('sidebar.closeGroup', { label: labelOf(child) }) : t('sidebar.openGroup', { label: labelOf(child) })"
                @click="toggleGroup(child)">
                <span class="sidebar-icon grid h-6 w-6 shrink-0 place-items-center text-current">
                  <SidebarEmojiIcon :item="child" :size="18" :active="isItemActive(child)" :just-on="false" />
                </span>
                <span class="flex-1 line-clamp-2 text-[13.5px] font-semibold leading-snug tracking-[-0.01em]" :title="labelOf(child)">{{ labelOf(child) }}</span>
                <span class="text-[11px] font-semibold text-(--text-soft)">{{ child.children.length }}</span>
                <span :class="['inline-grid h-4 w-4 place-items-center transition-transform duration-150', isExpanded(child) ? 'rotate-180' : 'rotate-0']">
                  <BaseIcon name="chevron-down" :size="12" />
                </span>
              </button>
              <div v-if="isExpanded(child)" class="mb-1 ml-4 flex flex-col border-l border-black/8 pl-1.5">
                <button v-for="leaf in child.children" :key="getItemKey(leaf)" type="button" :class="[
                  'sidebar-item-button',
                  'group relative flex w-full appearance-none items-center gap-2 border-0 text-left outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-(--brand) min-h-8 rounded-lg px-2.5 py-1 cursor-pointer',
                  isChildActive(leaf)
                    ? 'bg-(--brand-soft) text-(--brand)'
                    : 'bg-transparent text-(--text-muted) hover:bg-black/4 hover:text-(--text)',
                  isChildActive(leaf) ? 'is-active' : '',
                ]" @click="onNavigate(leaf)">
                  <span v-if="leaf.icon || emojiForItem(leaf)" class="sidebar-icon grid h-5 w-5 shrink-0 place-items-center text-current">
                    <SidebarEmojiIcon :item="leaf" :size="16" :active="isChildActive(leaf)" :just-on="isJustSelected(leaf)" />
                  </span>
                  <span :class="['line-clamp-2 text-[13.5px] font-medium leading-snug tracking-[-0.01em]', isChildActive(leaf) ? 'text-(--brand)' : 'text-current']" :title="labelOf(leaf)">{{ labelOf(leaf) }}</span>
                </button>
              </div>
            </template>
            <button v-else type="button" :class="[
              'sidebar-item-button',
              'group relative flex w-full appearance-none items-center gap-2 border-0 text-left outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-(--brand) min-h-8.5 rounded-lg px-3 py-1 cursor-pointer',
              isChildActive(child)
                ? 'bg-(--brand-soft) text-(--brand)'
                : 'bg-transparent text-(--text-muted) hover:bg-black/4 hover:text-(--text)',
              isChildActive(child) ? 'is-active' : '',
            ]" @click="onNavigate(child)">
              <span v-if="child.icon || emojiForItem(child)" class="sidebar-icon grid h-6 w-6 shrink-0 place-items-center text-current">
                <SidebarEmojiIcon :item="child" :size="18" :active="isChildActive(child)" :just-on="isJustSelected(child)" />
              </span>
              <span
                :class="['truncate text-[14px] font-medium leading-snug tracking-[-0.01em]', isChildActive(child) ? 'text-(--brand)' : 'text-current']">{{
                labelOf(child) }}</span>
            </button>
            </template>
          </div>
        </template>

        <!-- Leaf item -->
        <button v-else type="button" :class="[
          'sidebar-item-button',
          'group relative flex w-full items-center appearance-none border-0 text-left outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-(--brand) min-h-10 rounded-[10px] px-3 py-1.5 cursor-pointer',
          isItemActive(item)
            ? 'bg-(--brand-soft) text-(--brand)'
            : 'bg-transparent text-(--text-muted) hover:bg-black/4 hover:text-(--text)',
          isItemActive(item) ? 'is-active' : '',
        ]" :title="isCollapsed ? labelOf(item) : ''" @click="onNavigate(item)">
          <span v-if="isItemActive(item)" aria-hidden="true"
            class="absolute left-0 top-2 bottom-2 w-0.75 rounded-full bg-(--brand)"></span>

          <span :class="['flex flex-1 items-center gap-2', isCollapsed ? 'justify-center' : '']">
            <span class="sidebar-icon grid h-7 w-7 shrink-0 place-items-center text-current">
              <SidebarEmojiIcon :item="item" :size="22" :active="isItemActive(item)" :just-on="isJustSelected(item)" />
            </span>
            <span v-show="!isCollapsed"
              :class="['flex-1 text-[15px] font-semibold leading-snug tracking-[-0.01em]', isItemActive(item) ? 'text-(--brand)' : 'text-current']">
              <span class="line-clamp-2">{{ labelOf(item) }}</span>
            </span>
          </span>

          <span v-if="item.badge && !isCollapsed"
            class="ml-auto inline-grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">{{
              item.badge }}</span>
        </button>
      </div>
    </nav>

    <div class="border-t border-black/6"></div>

    <!-- User footer -->
    <p v-show="!isCollapsed"
      class="mt-3 mb-1 ml-4 text-[11px] font-bold uppercase leading-none tracking-[0.18em] text-(--text-soft)">
      {{ footerLabel || t('sidebar.signedInAs') }}
    </p>
    <footer :class="isCollapsed ? 'px-2 pb-4 pt-1' : 'px-3 pb-4 pt-1'">
      <div :class="[
        'flex items-center rounded-xl border border-(--border) bg-(--surface-muted)',
        isCollapsed ? 'flex-col justify-center gap-2 p-1.5' : 'gap-2.5 p-2.5',
      ]">
        <template v-if="user">
          <div aria-hidden="true"
            class="flex h-9 w-9 min-h-9 min-w-9 shrink-0 items-center justify-center rounded-full bg-(--brand) text-[13px] font-bold leading-none text-white">
            {{ user.initials }}
          </div>
          <div v-show="!isCollapsed" class="min-w-0 flex-1 overflow-hidden">
            <strong class="block truncate text-[14px] font-bold leading-tight text-(--text)">{{ user.name }}</strong>
            <span class="block truncate text-[12px] leading-tight text-(--text-muted)">{{ user.jobs || footerRole
              }}</span>
          </div>
        </template>

        <!-- Collapse toggle: bagian dari kartu "Masuk sebagai" -->
        <button type="button"
          class="app-sidebar-toggle flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-(--border) bg-(--surface) text-(--text-muted) transition-colors duration-150 hover:border-(--brand) hover:text-(--brand) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--brand) cursor-pointer"
          :class="{ 'ml-auto': !isCollapsed }"
          :aria-label="isCollapsed ? t('sidebar.show') : t('sidebar.hide')" :aria-pressed="isCollapsed"
          @click="isCollapsed = !isCollapsed" :title="isCollapsed ? t('sidebar.show') : t('sidebar.hide')">
          <BaseIcon :name="isCollapsed ? 'chevron-right' : 'chevron-left'" :size="16" />
        </button>
      </div>
    </footer>
  </aside>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import BaseIcon from "../icon";
import SidebarEmojiIcon from "./SidebarEmojiIcon.vue";
import { emojiForItem } from "./sidebarEmoji";
import { justSelectedPath, markJustSelected } from "./justSelected";
import { navLabel as navLabelFor } from "./navLabels";
import { cloneNavigation, getCachedSidebarNavigation, loadStrapiSidebarNavigation } from "./strapiNavigation";
import { currentLocaleCode, onLocaleChange } from "../../../i18n";
import { canViewAuditLog } from "../../../auth/access";
import { cmsBrand } from "../../../utils/cmsTheme";
import { MOBILE_NAV_QUERY, mobileNavOpen, closeMobileNav } from "./mobileNav";

const { t, locale } = useI18n();
const labelOf = (item) => navLabelFor(item, t, locale.value);
const isCollapsed = ref(false);
const router = useRouter();
const route = useRoute();

// Layar kecil: sidebar menjadi laci; tutup saat pindah halaman, dan jangan pakai mode ciut.
watch(() => route.fullPath, () => closeMobileNav());
let mobileMq = null;
const onMobileChange = () => {
  if (mobileMq?.matches) isCollapsed.value = false;
  else closeMobileNav();
};
onMounted(() => {
  mobileMq = window.matchMedia?.(MOBILE_NAV_QUERY) || null;
  mobileMq?.addEventListener?.('change', onMobileChange);
  onMobileChange();
});
onBeforeUnmount(() => mobileMq?.removeEventListener?.('change', onMobileChange));
const expandedGroups = ref(new Set());
/** Groups the user explicitly collapsed — wins over auto-expand when a child route is active. */
const userCollapsedGroups = ref(new Set());
const resolvedItems = ref([]);
const hasLoadedRemoteNavigation = ref(false);
let refreshTimerId = null;
let lastNavigationSignature = "";

function navigationSignature(items = []) {
  return JSON.stringify(
    (Array.isArray(items) ? items : []).map((item) => ({
      key: item?.key ?? "",
      label: item?.label ?? "",
      to: item?.to ?? "",
      order: item?.order ?? 0,
      icon: item?.icon ?? "",
      iconUrl: item?.iconUrl ?? "",
      defaultExpanded: Boolean(item?.defaultExpanded),
      badge: item?.badge ?? "",
      children: Array.isArray(item?.children) ? JSON.parse(navigationSignature(item.children)) : [],
    })),
  );
}

function applyResolvedItems(items, { fromRemote = false } = {}) {
  const nextItems = Array.isArray(items) ? items : [];
  const signature = navigationSignature(nextItems);
  if (signature === lastNavigationSignature) return false;

  lastNavigationSignature = signature;
  resolvedItems.value = nextItems;
  if (fromRemote) {
    hasLoadedRemoteNavigation.value = true;
  }
  return true;
}

function refreshRemoteNavigation() {
  hydrateRemoteNavigation();
}

const props = defineProps({
  items: {
    type: Array,
    required: true,
  },
  user: {
    type: Object,
    default: null,
  },
  brandLabel: {
    type: String,
    default: "Kebun",
  },
  brandTitle: {
    type: String,
    default: "Energi",
  },
  brandIcon: {
    type: String,
    default: "plan-logo",
  },
  brandIconSize: {
    type: [Number, String],
    default: 32,
  },
  navLabel: {
    type: String,
    default: "",
  },
  footerLabel: {
    type: String,
    default: "",
  },
  footerRole: {
    type: String,
    default: "Assistant Kebun",
  },
});

// Brand text from the CMS Theme Setting wins; the props are the built-in fallback.
const shownBrandLabel = computed(() => cmsBrand.appLabel || props.brandLabel);
const shownBrandTitle = computed(() => cmsBrand.appName || props.brandTitle);

// Logo URLs that failed to load (e.g. the file is gone from the CMS uploads).
const failedLogoUrls = ref(new Set());
function markLogoFailed(url) {
  if (!url || failedLogoUrls.value.has(url)) return;
  failedLogoUrls.value = new Set([...failedLogoUrls.value, url]);
}
const showCmsLogo = computed(() => Boolean(cmsBrand.logoUrl) && !failedLogoUrls.value.has(cmsBrand.logoUrl));
const showCmsDarkLogo = computed(() => Boolean(cmsBrand.logoDarkUrl) && !failedLogoUrls.value.has(cmsBrand.logoDarkUrl));

const visibleItems = computed(() => resolvedItems.value.filter((item) => (
  item?.to !== "/audit-log" || canViewAuditLog(props.user)
)));

function isJustSelected(item) {
  return Boolean(item?.to) && justSelectedPath.value === item.to;
}

function onNavigate(item) {
  if (item?.to) markJustSelected(item.to);
  if (item?.to) closeMobileNav();
  if (item?.to) {
    router.push(item.to).catch(() => { });
  }
}

function getItemKey(item) {
  return item?.key || item?.to || item?.label;
}

function hasChildren(item) {
  return Array.isArray(item?.children) && item.children.length > 0;
}

function pathMatches(base, p) {
  if (!base || typeof base !== 'string') return false;
  const normalizedBase = base.endsWith('/') ? base.slice(0, -1) : base;
  const normalizedPath = p || '';
  return normalizedPath === normalizedBase || normalizedPath.startsWith(normalizedBase + '/');
}

function isChildActive(child) {
  if (hasChildren(child)) return child.children.some(isChildActive);
  return Boolean(child?.to) && pathMatches(child.to, route.path);
}

function isItemActive(item) {
  if (hasChildren(item)) {
    if (item?.to && pathMatches(item.to, route.path)) return true;
    return item.children.some(isChildActive);
  }
  return Boolean(item?.to) && pathMatches(item.to, route.path);
}

function isExpanded(item) {
  const key = getItemKey(item);
  if (userCollapsedGroups.value.has(key)) return false;
  return expandedGroups.value.has(key);
}

function toggleGroup(item) {
  const key = getItemKey(item);
  const nextExpanded = new Set(expandedGroups.value);
  const nextCollapsed = new Set(userCollapsedGroups.value);

  if (isExpanded(item)) {
    nextExpanded.delete(key);
    nextCollapsed.add(key);
  } else {
    nextExpanded.add(key);
    nextCollapsed.delete(key);
  }

  expandedGroups.value = nextExpanded;
  userCollapsedGroups.value = nextCollapsed;
}

watch(
  () => props.items,
  (items) => {
    if (!hasLoadedRemoteNavigation.value) {
      applyResolvedItems(cloneNavigation(items));
    }
  },
  { immediate: true, deep: true }
)

async function hydrateRemoteNavigation() {
  const requestedLocale = currentLocaleCode()
  const remoteItems = await loadStrapiSidebarNavigation(requestedLocale)
  // Ignore an answer for a language that is no longer selected.
  if (requestedLocale !== currentLocaleCode()) return
  if (Array.isArray(remoteItems) && remoteItems.length > 0) {
    applyResolvedItems(remoteItems, { fromRemote: true })
  }
}

// Language switch: show the menu already known for that language (if any), then refresh it.
onLocaleChange(() => {
  const cached = getCachedSidebarNavigation()
  if (cached) applyResolvedItems(cached, { fromRemote: true })
  hydrateRemoteNavigation()
})

onMounted(() => {
  hydrateRemoteNavigation()

  window.addEventListener('focus', refreshRemoteNavigation)
  document.addEventListener('visibilitychange', handleVisibilityChange)
  refreshTimerId = globalThis.setInterval(() => {
    if (!document.hidden) {
      refreshRemoteNavigation()
    }
  }, 15000)
})

onBeforeUnmount(() => {
  window.removeEventListener('focus', refreshRemoteNavigation)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  if (refreshTimerId !== null) {
    globalThis.clearInterval(refreshTimerId)
    refreshTimerId = null
  }
})

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') {
    refreshRemoteNavigation()
  }
}

watch(
  [() => route.path, resolvedItems],
  () => {
    const nextExpanded = new Set(expandedGroups.value);
    const nextCollapsed = new Set(userCollapsedGroups.value);

    const groups = (items) => items.flatMap((i) => (hasChildren(i) ? [i, ...groups(i.children)] : []));
    groups(resolvedItems.value).forEach((item) => {

      const key = getItemKey(item);
      const active = isItemActive(item);

      // Leaving a section clears the manual collapse so the next visit can auto-open.
      if (!active) {
        nextCollapsed.delete(key);
      }

      if (item.defaultExpanded || (active && !nextCollapsed.has(key))) {
        nextExpanded.add(key);
      }
    });

    expandedGroups.value = nextExpanded;
    userCollapsedGroups.value = nextCollapsed;
  },
  { immediate: true },
);
</script>

<style scoped>
.app-sidebar-backdrop { display: none; }
@media (max-width: 920px) {
  .app-sidebar {
    position: fixed; top: 0; bottom: 0; left: 0; z-index: 70; width: min(300px, 86vw) !important; height: 100dvh;
    transform: translateX(-105%); transition: transform .22s ease; box-shadow: none; visibility: hidden;
  }
  .app-sidebar.is-open { transform: none; visibility: visible; box-shadow: 0 20px 60px rgb(2 6 23 / .3); }
  .app-sidebar-toggle { display: none; }
  .app-sidebar-backdrop { display: block; position: fixed; inset: 0; z-index: 65; background: rgb(15 23 42 / .45); }
}
@media (max-width: 920px) and (prefers-reduced-motion: reduce) { .app-sidebar { transition: none; } }
:global(.theme-dark) .sidebar-item-button.is-active .sidebar-icon {
  color: #ffffff;
}

:global(.theme-dark) .sidebar-item-button:not(.is-active) .sidebar-icon {
  color: var(--text-muted);
}

:global(html:not(.theme-dark)) .sidebar-item-button.is-active .sidebar-icon {
  color: var(--brand);
}

:global(html:not(.theme-dark)) .sidebar-item-button:not(.is-active) .sidebar-icon {
  color: var(--text-muted);
}

/* CMS logo: swap to the dark variant only when one is uploaded. */
.brand-logo-dark {
  display: none;
}

:global(.theme-dark) .brand-logo-light {
  display: none;
}

:global(.theme-dark) .brand-logo-dark {
  display: block;
}
</style>
