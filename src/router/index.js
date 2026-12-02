import { createRouter, createWebHistory } from 'vue-router'
import DashboardModule from '../modules/dashboard'
import PekerjaModule from '../modules/pekerja'
import SensusModule from '../modules/sensus'
import PlanningModule from '../modules/planning'
import PembersihanModule from '../modules/pembersihan'
import PemupukanModule from '../modules/pemupukan'
import PanenModule from '../modules/panen'
import PengirimanPenerimaanModule from '../modules/pengiriman-penerimaan'
import BlocksModule from '../modules/masterdata/blocks'
import PetakModule from '../modules/masterdata/petak'
import TphModule from '../modules/masterdata/tph'
import DriverModule from '../modules/masterdata/driver'
import VehicleModule from '../modules/masterdata/vehicle'
import AktifitasKebunModule from '../modules/masterdata/aktifitas-kebun'
import GroupOfWorkModule from '../modules/masterdata/group-of-work'
import SensusProgressStatusModule from '../modules/masterdata/sensus-progress-status'
import DestinationModule from '../modules/masterdata/destination'
import FullfilMappingModule from '../modules/masterdata/fullfil-mapping'
import FullfilParamsModule from '../modules/masterdata/fullfil-params'
import FullfilPaymentModule from '../modules/masterdata/fullfil-payment'
import WageRuleModule from '../modules/masterdata/wage-rule'
import WageFormulaModule from '../modules/masterdata/wage-formula'
import UpahModule from '../modules/upah'
import MasterDataModule from '../modules/masterdata'
import TypeOfAcceptModule from '../modules/masterdata/type-of-accept'
import NotificationTypeModule from '../modules/masterdata/notification-type'
import TypeOfComponentModule from '../modules/masterdata/type-of-component'
import TypeOfNeedModule from '../modules/masterdata/type-of-need'
import TypeOfUnitModule from '../modules/masterdata/type-of-unit'
import MasterDataPekerjaModule from '../modules/masterdata/pekerja'
import ProfileModule from '../modules/profile'
import UserManagementModule from '../modules/user-management'
import PerformanceOverviewModule from '../modules/performance-overview'
import AuditLogModule from '../modules/audit-log'
import BantuanModule from '../modules/bantuan'
import ChatModule from '../modules/chat'
import navigation from '../modules/shared/navigation'
import ComingSoon from '../components/ComingSoon.vue'
import { isAuthenticated, redirectToKeycloakLogin, tryRestoreSession } from '../auth/keycloak'
import userManagementService from '../modules/user-management/services/userManagementService'
import { finishRouteTransition, startRouteTransition } from './navigationTransition'
import { resolveModuleAvailability } from '../modules/shared/modules/moduleAvailability'

const routes = [
  { path: '/', redirect: '/dashboard', meta: { requiresAuth: true } },
  ...MasterDataModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...DashboardModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  // ...PekerjaModule.routes.map(route => ({
  //   ...route,
  //   meta: route.meta
  //     ? { ...route.meta, requiresAuth: true }
  //     : { requiresAuth: true }
  // })),
  ...SensusModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...PlanningModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...PembersihanModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...PemupukanModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...PanenModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...PengirimanPenerimaanModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...TphModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...PetakModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...BlocksModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...DriverModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...VehicleModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...AktifitasKebunModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...GroupOfWorkModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...SensusProgressStatusModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...TypeOfAcceptModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...NotificationTypeModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...TypeOfComponentModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...TypeOfNeedModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...TypeOfUnitModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...MasterDataPekerjaModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...PerformanceOverviewModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...DestinationModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...FullfilMappingModule.routes.map(route => ({
    ...route,
    meta: { ...(route.meta || {}), requiresAuth: true }
  })),
  ...FullfilParamsModule.routes.map(route => ({
    ...route,
    meta: { ...(route.meta || {}), requiresAuth: true }
  })),
  ...FullfilPaymentModule.routes.map(route => ({
    ...route,
    meta: { ...(route.meta || {}), requiresAuth: true }
  })),
  ...WageRuleModule.routes.map(route => ({
    ...route,
    meta: { ...(route.meta || {}), requiresAuth: true }
  })),
  ...WageFormulaModule.routes.map(route => ({
    ...route,
    meta: { ...(route.meta || {}), requiresAuth: true }
  })),
  ...UpahModule.routes.map(route => ({
    ...route,
    meta: { ...(route.meta || {}), requiresAuth: true }
  })),
  ...ProfileModule.routes.map(route => ({
    ...route,
    meta: route.meta
      ? { ...route.meta, requiresAuth: true }
      : { requiresAuth: true }
  })),
  ...UserManagementModule.routes.map(route => ({
    ...route,
    meta: { ...(route.meta || {}), requiresAuth: true }
  })),
  ...AuditLogModule.routes.map(route => ({
    ...route,
    meta: { ...(route.meta || {}), requiresAuth: true }
  })),
  ...BantuanModule.routes.map(route => ({
    ...route,
    meta: { ...(route.meta || {}), requiresAuth: true }
  })),
  ...ChatModule.routes.map(route => ({
    ...route,
    meta: { ...(route.meta || {}), requiresAuth: true }
  }))
]

function collectNavigationRoutes(items) {
  const collected = []

  items.forEach((item) => {
    if (item?.to) {
      collected.push({ path: item.to, name: item.label })
    }

    if (Array.isArray(item?.children) && item.children.length > 0) {
      collected.push(...collectNavigationRoutes(item.children))
    }
  })

  return collected
}

// Add placeholder routes for navigation items without modules
const existingPaths = new Set(routes.map(r => r.path))
collectNavigationRoutes(navigation).forEach((item) => {
  if (!existingPaths.has(item.path)) {
    routes.push({
      path: item.path,
      name: item.name,
      component: ComingSoon,
      props: { title: item.name },
      meta: { requiresAuth: true }
    })
    existingPaths.add(item.path)
  }
})

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
})

router.beforeEach(async (to) => {
  startRouteTransition()

  // Module on/off from the CMS (menu item status). Decided before the page
  // mounts; App.vue shows a notice instead of a closed module.
  await resolveModuleAvailability(to.path)

  if (to.query?.code) {
    if (to.matched.some(record => record.meta?.requiresAuditReader)) {
      return { path: '/dashboard', query: to.query }
    }
    return true
  }

  const requiresAuth = to.matched.some(record => record.meta?.requiresAuth)
  if (!requiresAuth) {
    return true
  }

  if (isAuthenticated()) {
    if (to.matched.some(record => record.meta?.requiresOwner)) {
      try {
        const access = await userManagementService.verifyOwnerAccess()
        return access?.isOwner === true ? true : '/dashboard'
      } catch {
        return '/dashboard'
      }
    }
    if (to.matched.some(record => record.meta?.requiresWorkerProfileAccess)) {
      try {
        const access = await userManagementService.verifyWorkerProfileAccess()
        return access?.canViewWorkerProfiles === true ? true : '/master-data/pekerja'
      } catch {
        return '/master-data/pekerja'
      }
    }
    if (to.matched.some(record => record.meta?.requiresAuditReader)) {
      try {
        const access = await userManagementService.verifyWorkerProfileAccess()
        return access?.canViewWorkerProfiles === true ? true : '/dashboard'
      } catch {
        return '/dashboard'
      }
    }
    return true
  }

  // Try to silently restore session via httpOnly refresh-token cookie.
  // On page reload the in-memory access token is gone, but the cookie may still be valid.
  const restored = await tryRestoreSession()
  if (restored) {
    if (to.matched.some(record => record.meta?.requiresOwner)) {
      try {
        const access = await userManagementService.verifyOwnerAccess()
        return access?.isOwner === true ? true : '/dashboard'
      } catch {
        return '/dashboard'
      }
    }
    if (to.matched.some(record => record.meta?.requiresWorkerProfileAccess)) {
      try {
        const access = await userManagementService.verifyWorkerProfileAccess()
        return access?.canViewWorkerProfiles === true ? true : '/master-data/pekerja'
      } catch {
        return '/master-data/pekerja'
      }
    }
    if (to.matched.some(record => record.meta?.requiresAuditReader)) {
      try {
        const access = await userManagementService.verifyWorkerProfileAccess()
        return access?.canViewWorkerProfiles === true ? true : '/dashboard'
      } catch {
        return '/dashboard'
      }
    }
    return true
  }

  redirectToKeycloakLogin()
  return false
})

router.afterEach(() => finishRouteTransition())
router.onError(() => finishRouteTransition())

export default router
