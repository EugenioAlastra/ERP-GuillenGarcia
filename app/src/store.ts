import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AppData, Movement, Receivable, RecurringRule, UsdRate } from './lib/types'
import { DATA_VERSION, SYS, defaultCategories, defaultSettings, demoData, emptyData } from './lib/defaults'
import { occurrenceId } from './lib/engine'
import { round2, today, uid } from './lib/utils'

type Mutator = (d: AppData) => void

interface Store {
  data: AppData
  hydratedFromCloud: boolean
  update: (fn: Mutator) => void
  replaceAll: (d: AppData) => void
  resetEmpty: () => void
  loadDemo: () => void
  setRates: (rates: UsdRate[]) => void
  // Acciones de negocio
  addMovement: (m: Omit<Movement, 'id'>) => string
  deleteMovement: (id: string) => void
  settleOccurrence: (rule: RecurringRule, month: string, p: { amount: number; date: string; accountId: string }) => void
  skipOccurrence: (rule: RecurringRule, month: string) => void
  undoOccurrence: (occId: string) => void
  addReceivable: (r: Omit<Receivable, 'id' | 'payments' | 'movementId'>, payNow: boolean) => void
  payReceivable: (receivableId: string, p: { amount: number; date: string; accountId: string }) => void
  deleteReceivable: (id: string) => void
  deleteReceivablePayment: (receivableId: string, paymentId: string) => void
}

/** Completa campos nuevos en datos guardados con versiones anteriores */
export const upgrade = (d: AppData): AppData => {
  const cats = [...d.categories]
  for (const c of defaultCategories()) if (c.system && !cats.some((x) => x.id === c.id)) cats.push(c)
  const settings = { ...defaultSettings(), ...d.settings }
  if (/^Estudio Contable( \(demo\))?$/.test(settings.studioName)) settings.studioName = defaultSettings().studioName
  return { ...d, version: DATA_VERSION, invoices: d.invoices ?? [], categories: cats, settings }
}

const touch = (d: AppData) => {
  d.updatedAt = new Date().toISOString()
}

export const useStore = create<Store>()(
  persist(
    (set, get) => {
      const update = (fn: Mutator) => {
        const d = structuredClone(get().data)
        fn(d)
        touch(d)
        set({ data: d })
      }
      return {
        data: demoData(),
        hydratedFromCloud: false,
        update,
        replaceAll: (d) => set({ data: d }),
        resetEmpty: () => set({ data: emptyData() }),
        loadDemo: () => set({ data: demoData() }),
        setRates: (rates) =>
          set((s) => ({ data: { ...s.data, usdRates: rates, usdRatesFetchedAt: new Date().toISOString() } })),

        addMovement: (m) => {
          const id = uid()
          update((d) => {
            d.movements.push({ ...m, id, amount: round2(m.amount) })
          })
          return id
        },

        deleteMovement: (id) =>
          update((d) => {
            const mov = d.movements.find((x) => x.id === id)
            d.movements = d.movements.filter((x) => x.id !== id)
            if (mov?.occurrenceId) d.settlements = d.settlements.filter((s) => s.movementId !== id)
            if (mov?.receivableId) {
              const r = d.receivables.find((x) => x.id === mov.receivableId)
              if (r) {
                r.payments = r.payments.filter((p) => p.movementId !== id)
                if (r.movementId === id) r.movementId = undefined
              }
            }
          }),

        settleOccurrence: (rule, month, p) =>
          update((d) => {
            const occId = occurrenceId(rule.id, month)
            if (d.settlements.some((s) => s.occurrenceId === occId)) return
            const movId = uid()
            d.movements.push({
              id: movId,
              date: p.date,
              type: rule.kind,
              accountId: p.accountId,
              amount: round2(p.amount),
              categoryId: rule.categoryId ?? (rule.kind === 'ingreso' ? SYS.honorarios : SYS.otrosGastos),
              clientId: rule.clientId,
              description: rule.name,
              occurrenceId: occId,
            })
            d.settlements.push({ occurrenceId: occId, status: 'hecho', movementId: movId, amount: round2(p.amount), date: p.date })
          }),

        skipOccurrence: (rule, month) =>
          update((d) => {
            const occId = occurrenceId(rule.id, month)
            if (d.settlements.some((s) => s.occurrenceId === occId)) return
            d.settlements.push({ occurrenceId: occId, status: 'omitido', date: today() })
          }),

        undoOccurrence: (occId) =>
          update((d) => {
            const s = d.settlements.find((x) => x.occurrenceId === occId)
            if (!s) return
            d.settlements = d.settlements.filter((x) => x.occurrenceId !== occId)
            if (s.movementId) d.movements = d.movements.filter((m) => m.id !== s.movementId)
          }),

        addReceivable: (r, payNow) =>
          update((d) => {
            const id = uid()
            let movementId: string | undefined
            if (payNow && r.paidFromAccountId) {
              movementId = uid()
              d.movements.push({
                id: movementId,
                date: r.date,
                type: 'gasto',
                accountId: r.paidFromAccountId,
                amount: round2(r.amount),
                categoryId: SYS.porCliente,
                clientId: r.clientId,
                description: `Pagado por cuenta de cliente: ${r.description}`,
                receivableId: id,
              })
            }
            d.receivables.push({ ...r, id, amount: round2(r.amount), movementId, payments: [] })
          }),

        payReceivable: (receivableId, p) =>
          update((d) => {
            const r = d.receivables.find((x) => x.id === receivableId)
            if (!r) return
            const movementId = uid()
            d.movements.push({
              id: movementId,
              date: p.date,
              type: 'ingreso',
              accountId: p.accountId,
              amount: round2(p.amount),
              categoryId: r.categoryId ?? (r.kind === 'reintegro' ? SYS.reintegros : r.kind === 'honorario' ? SYS.honorarios : SYS.otrosIngresos),
              clientId: r.clientId,
              description: `Cobro: ${r.description}`,
              receivableId: r.id,
            })
            r.payments.push({ id: uid(), date: p.date, amount: round2(p.amount), accountId: p.accountId, movementId })
          }),

        deleteReceivable: (id) =>
          update((d) => {
            d.receivables = d.receivables.filter((x) => x.id !== id)
            d.movements = d.movements.filter((m) => m.receivableId !== id)
          }),

        deleteReceivablePayment: (receivableId, paymentId) =>
          update((d) => {
            const r = d.receivables.find((x) => x.id === receivableId)
            if (!r) return
            const p = r.payments.find((x) => x.id === paymentId)
            r.payments = r.payments.filter((x) => x.id !== paymentId)
            if (p) d.movements = d.movements.filter((m) => m.id !== p.movementId)
          }),
      }
    },
    {
      name: 'erp-finanzas',
      version: DATA_VERSION,
      partialize: (s) => ({ data: s.data }),
      migrate: (persisted, version) => {
        const p = persisted as { data: AppData }
        if (!p?.data) return { data: demoData() } as never
        if (p.data.isDemo && version < DATA_VERSION) return { data: demoData() } as never
        return { data: upgrade(p.data) } as never
      },
      // Al abrir, se actualizan siempre los datos guardados (categorías nuevas, nombre del estudio…)
      merge: (persisted, current) => {
        const p = persisted as { data?: AppData } | undefined
        return { ...current, ...(p?.data ? { data: upgrade(p.data) } : {}) }
      },
    },
  ),
)

export const useData = () => useStore((s) => s.data)
