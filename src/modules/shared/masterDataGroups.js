// Kelompok menu Data Master menurut fungsi (keputusan pemilik produk 30 Nov 2026: sub-menu bertingkat).
// Dipakai menu bawaan (navigation.js), label menu (navLabels.js), dan halaman /master-data.
// Struktur yang sama dibuat di CMS oleh seed energi-cms (src/index.js, seedMasterDataGroupsOnce).
export const MASTER_DATA_GROUPS = [
  {
    key: 'md-lokasi',
    labelKey: 'nav.mdGroup.lokasi',
    paths: ['/master-data/blocks', '/master-data/petak', '/master-data/tph', '/master-data/destination']
  },
  {
    key: 'md-pekerjaan',
    labelKey: 'nav.mdGroup.pekerjaan',
    paths: ['/master-data/group-of-work', '/master-data/aktifitas-kebun', '/master-data/sensus-progress-status', '/master-data/type-of-accept', '/master-data/notification-type']
  },
  {
    key: 'md-tenaga',
    labelKey: 'nav.mdGroup.tenaga',
    paths: ['/master-data/pekerja', '/master-data/driver', '/master-data/vehicle']
  },
  {
    key: 'md-kebutuhan',
    labelKey: 'nav.mdGroup.kebutuhan',
    paths: ['/master-data/type-of-component', '/master-data/type-of-need', '/master-data/type-of-unit', '/master-data/fullfil-mapping', '/master-data/fullfil-params']
  },
  {
    key: 'md-upah',
    labelKey: 'nav.mdGroup.upah',
    paths: ['/master-data/fullfil-payment', '/master-data/wage-rule', '/master-data/wage-formula']
  }
]

const norm = (to) => String(to || '').replace(/\/+$/, '')

/**
 * Kelompokkan daftar menu Data Master datar. Hasil: [{ key, labelKey, items: [...] }];
 * menu yang belum masuk kelompok mana pun dikumpulkan di kelompok 'md-lainnya'.
 */
export function groupMasterDataItems(items = []) {
  const list = Array.isArray(items) ? items.filter((i) => i?.to) : []
  const used = new Set()
  const groups = MASTER_DATA_GROUPS.map((g) => {
    const members = g.paths.map((p) => list.find((i) => norm(i.to) === p)).filter(Boolean)
    members.forEach((m) => used.add(m))
    return { key: g.key, labelKey: g.labelKey, items: members }
  }).filter((g) => g.items.length)
  const rest = list.filter((i) => !used.has(i))
  if (rest.length) groups.push({ key: 'md-lainnya', labelKey: 'nav.mdGroup.lainnya', items: rest })
  return groups
}

/** Ratakan menu bertingkat menjadi daftar halaman (hanya item yang punya alamat). */
export function flattenMenu(items = []) {
  return (Array.isArray(items) ? items : []).flatMap((i) => [
    ...(i?.to ? [i] : []),
    ...flattenMenu(i?.children)
  ])
}
