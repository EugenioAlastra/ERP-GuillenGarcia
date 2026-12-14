// Sincronización entre las personas del estudio.
// Cada dispositivo guarda la última versión que vio de la nube ("base"). Si al guardar
// alguien cambió algo en el medio, se combinan los cambios de los dos: se parte de lo
// que está en la nube y se aplica encima solo lo que cambió este dispositivo.
import type { AppData } from './types'

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

type Item = Record<string, unknown>
const LISTS: { key: keyof AppData; id: string }[] = [
  { key: 'accounts', id: 'id' },
  { key: 'clients', id: 'id' },
  { key: 'categories', id: 'id' },
  { key: 'movements', id: 'id' },
  { key: 'rules', id: 'id' },
  { key: 'settlements', id: 'occurrenceId' },
  { key: 'receivables', id: 'id' },
  { key: 'scenarios', id: 'id' },
  { key: 'invoices', id: 'id' },
]

const mergeList = (base: Item[] = [], local: Item[] = [], remote: Item[] = [], id: string) => {
  const b = new Map(base.map((x) => [x[id], x]))
  const l = new Map(local.map((x) => [x[id], x]))
  const out = new Map(remote.map((x) => [x[id], x]))
  // Lo que este dispositivo agregó o cambió
  for (const [k, item] of l) if (!b.has(k) || !same(b.get(k), item)) out.set(k, item)
  // Lo que este dispositivo borró (si nadie lo cambió mientras tanto)
  for (const [k, item] of b) if (!l.has(k) && same(out.get(k), item)) out.delete(k)
  return [...out.values()]
}

export const mergeData = (base: AppData | null, local: AppData, remote: AppData): AppData => {
  if (!base) return remote
  const out = { ...remote } as Record<string, unknown>
  for (const { key, id } of LISTS) out[key] = mergeList(base[key] as unknown as Item[], local[key] as unknown as Item[], remote[key] as unknown as Item[], id)
  const settings = { ...remote.settings } as Record<string, unknown>
  const bs = base.settings as unknown as Record<string, unknown>
  const ls = local.settings as unknown as Record<string, unknown>
  for (const k of Object.keys(ls)) if (!same(bs[k], ls[k])) settings[k] = ls[k]
  out.settings = settings
  if ((local.usdRatesFetchedAt ?? '') > (remote.usdRatesFetchedAt ?? '')) {
    out.usdRates = local.usdRates
    out.usdRatesFetchedAt = local.usdRatesFetchedAt
  }
  if (local.isDemo !== base.isDemo) out.isDemo = local.isDemo
  out.updatedAt = new Date().toISOString()
  return out as unknown as AppData
}

export const sameData = same

// La última versión de la nube que vio este dispositivo (sobrevive a recargas y a estar sin internet)
const BASE_KEY = 'erp-base'
export const readBase = (): { version: string; data: AppData } | null => {
  try {
    return JSON.parse(localStorage.getItem(BASE_KEY) ?? 'null')
  } catch {
    return null
  }
}
export const writeBase = (version: string, data: AppData) => {
  try {
    localStorage.setItem(BASE_KEY, JSON.stringify({ version, data }))
  } catch {
    /* sin espacio: se vuelve a bajar la próxima vez */
  }
}
export const clearBase = () => localStorage.removeItem(BASE_KEY)
