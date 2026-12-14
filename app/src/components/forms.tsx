import { useMemo, useState } from 'react'
import { create } from 'zustand'
import clsx from 'clsx'
import { ArrowDownCircle, ArrowLeftRight, ArrowUpCircle, Save, Trash2 } from 'lucide-react'
import { useData, useStore } from '../store'
import type {
  Account,
  AccountType,
  Category,
  CategoryKind,
  Client,
  Currency,
  Frequency,
  MovementType,
  Receivable,
  ReceivableKind,
  RecurringRule,
} from '../lib/types'
import { FREQ_LABEL, accountBalance, receivableBalance, ruleAmountFor } from '../lib/engine'
import { newRule } from '../lib/defaults'
import { currentMonth, dateInMonth, money, monthName, today, uid } from '../lib/utils'
import { Button, CATEGORY_ICONS, CatIcon, Field, Input, Modal, MoneyInput, Segmented, Select, Textarea, Toggle, toast } from './ui'

// ---------- Controlador global de formularios ----------
type ModalSpec =
  | { type: 'movement'; movementType?: MovementType; id?: string }
  | { type: 'rule'; kind: CategoryKind; id?: string; clientId?: string; scenarioId?: string }
  | { type: 'settle'; ruleId: string; month: string; scenario?: false }
  | { type: 'receivable'; id?: string; clientId?: string }
  | { type: 'payReceivable'; id: string }
  | { type: 'account'; id?: string }
  | { type: 'client'; id?: string }
  | { type: 'category'; id?: string; kind?: CategoryKind }

interface ModalState {
  stack: ModalSpec[]
  open: (m: ModalSpec) => void
  close: () => void
}
export const useModals = create<ModalState>((set) => ({
  stack: [],
  open: (m) => set((s) => ({ stack: [...s.stack, m] })),
  close: () => set((s) => ({ stack: s.stack.slice(0, -1) })),
}))
export const openModal = (m: ModalSpec) => useModals.getState().open(m)

export const ModalHost = () => {
  const stack = useModals((s) => s.stack)
  const close = useModals((s) => s.close)
  return (
    <>
      {stack.map((m, i) => {
        const key = `${i}-${m.type}`
        switch (m.type) {
          case 'movement':
            return <MovementForm key={key} spec={m} onClose={close} />
          case 'rule':
            return <RuleForm key={key} spec={m} onClose={close} />
          case 'settle':
            return <SettleForm key={key} spec={m} onClose={close} />
          case 'receivable':
            return <ReceivableForm key={key} spec={m} onClose={close} />
          case 'payReceivable':
            return <PayReceivableForm key={key} id={m.id} onClose={close} />
          case 'account':
            return <AccountForm key={key} id={m.id} onClose={close} />
          case 'client':
            return <ClientForm key={key} id={m.id} onClose={close} />
          case 'category':
            return <CategoryForm key={key} id={m.id} kind={m.kind} onClose={close} />
        }
      })}
    </>
  )
}

// ---------- Selectores reutilizables ----------
export const AccountSelect = ({ value, onChange, currency }: { value: string; onChange: (v: string) => void; currency?: Currency }) => {
  const data = useData()
  const accounts = data.accounts.filter((a) => !a.archived && (!currency || a.currency === currency))
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)}>
      {!value && <option value="">Elegí una cuenta…</option>}
      {accounts.map((a) => (
        <option key={a.id} value={a.id}>
          {a.name} · {money(accountBalance(data, a), a.currency)}
        </option>
      ))}
    </Select>
  )
}

export const CategorySelect = ({ value, onChange, kind }: { value?: string; onChange: (v: string) => void; kind: CategoryKind }) => {
  const data = useData()
  return (
    <Select value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
      <option value="">Sin categoría</option>
      {data.categories
        .filter((c) => c.kind === kind)
        .map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
    </Select>
  )
}

export const ClientSelect = ({ value, onChange, required }: { value?: string; onChange: (v: string) => void; required?: boolean }) => {
  const data = useData()
  const clients = [...data.clients].filter((c) => !c.archived).sort((a, b) => a.name.localeCompare(b.name))
  return (
    <div className="flex gap-2">
      <Select value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        <option value="">{required ? 'Elegí un cliente…' : 'Ninguno'}</option>
        {clients.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
      <Button type="button" variant="secondary" onClick={() => openModal({ type: 'client' })} title="Nuevo cliente">
        +
      </Button>
    </div>
  )
}

const firstAccount = (accounts: Account[], currency?: Currency) =>
  accounts.find((a) => !a.archived && (!currency || a.currency === currency))?.id ?? ''

// ---------- Movimiento (ingreso / gasto / transferencia) ----------
const MovementForm = ({ spec, onClose }: { spec: { movementType?: MovementType; id?: string }; onClose: () => void }) => {
  const data = useData()
  const { addMovement, update, deleteMovement } = useStore()
  const existing = data.movements.find((m) => m.id === spec.id)
  const [type, setType] = useState<MovementType>(existing?.type ?? spec.movementType ?? 'ingreso')
  const [amount, setAmount] = useState(existing?.amount ?? 0)
  const [toAmount, setToAmount] = useState(existing?.toAmount ?? 0)
  const [accountId, setAccountId] = useState(existing?.accountId ?? firstAccount(data.accounts))
  const [toAccountId, setToAccountId] = useState(existing?.toAccountId ?? '')
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? '')
  const [clientId, setClientId] = useState(existing?.clientId ?? '')
  const [date, setDate] = useState(existing?.date ?? today())
  const [description, setDescription] = useState(existing?.description ?? '')

  const acc = data.accounts.find((a) => a.id === accountId)
  const toAcc = data.accounts.find((a) => a.id === toAccountId)
  const crossCurrency = type === 'transferencia' && acc && toAcc && acc.currency !== toAcc.currency
  const linked = existing && (existing.occurrenceId || existing.receivableId)

  const save = () => {
    if (!amount) return toast('Poné un importe', 'error')
    if (!accountId) return toast('Elegí una cuenta', 'error')
    if (type === 'transferencia' && (!toAccountId || toAccountId === accountId)) return toast('Elegí la cuenta de destino', 'error')
    const payload = {
      type,
      amount,
      accountId,
      toAccountId: type === 'transferencia' ? toAccountId : undefined,
      toAmount: crossCurrency ? toAmount : undefined,
      categoryId: type === 'transferencia' ? undefined : categoryId || undefined,
      clientId: clientId || undefined,
      date,
      description: description || (type === 'transferencia' ? 'Transferencia entre cuentas' : ''),
    }
    if (existing) {
      update((d) => {
        const m = d.movements.find((x) => x.id === existing.id)
        if (m) Object.assign(m, payload)
      })
      toast('Movimiento actualizado')
    } else {
      addMovement(payload)
      toast(type === 'ingreso' ? '¡Ingreso cargado!' : type === 'gasto' ? 'Gasto cargado' : 'Transferencia cargada')
    }
    onClose()
  }

  const title = existing ? 'Editar movimiento' : type === 'ingreso' ? 'Cargar un ingreso' : type === 'gasto' ? 'Cargar un gasto' : 'Pasar plata entre cuentas'

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      footer={
        <>
          {existing && (
            <Button
              variant="ghost"
              icon={Trash2}
              className="mr-auto text-red-600"
              onClick={() => {
                if (confirm(linked ? 'Este movimiento está vinculado a un fijo o a una deuda. Si lo borrás, ese ítem vuelve a quedar pendiente. ¿Borrar?' : '¿Borrar este movimiento?')) {
                  deleteMovement(existing.id)
                  toast('Movimiento borrado')
                  onClose()
                }
              }}
            >
              Borrar
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button icon={Save} onClick={save} variant={type === 'gasto' ? 'danger' : type === 'ingreso' ? 'success' : 'primary'}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {!existing && (
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['ingreso', 'Entró plata', ArrowDownCircle, 'emerald'],
                ['gasto', 'Salió plata', ArrowUpCircle, 'red'],
                ['transferencia', 'Entre cuentas', ArrowLeftRight, 'sky'],
              ] as const
            ).map(([t, label, Icon, c]) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setType(t)
                  setCategoryId('')
                }}
                className={clsx(
                  'flex flex-col items-center gap-1 rounded-2xl border-2 p-3 text-sm font-semibold transition',
                  type === t
                    ? { emerald: 'border-emerald-500 bg-emerald-50 text-emerald-700', red: 'border-red-500 bg-red-50 text-red-700', sky: 'border-sky-500 bg-sky-50 text-sky-700' }[c]
                    : 'border-slate-200 text-slate-500',
                )}
              >
                <Icon size={24} />
                {label}
              </button>
            ))}
          </div>
        )}
        <Field label="Importe">
          <MoneyInput value={amount} onChange={setAmount} currency={acc?.currency} autoFocus />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={type === 'transferencia' ? 'Desde la cuenta' : type === 'ingreso' ? '¿A qué cuenta entró?' : '¿De qué cuenta salió?'}>
            <AccountSelect value={accountId} onChange={setAccountId} />
          </Field>
          {type === 'transferencia' ? (
            <Field label="Hacia la cuenta">
              <AccountSelect value={toAccountId} onChange={setToAccountId} />
            </Field>
          ) : (
            <Field label="Fecha">
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
          )}
        </div>
        {crossCurrency && (
          <Field label={`¿Cuánto entró en ${toAcc!.name}?`} hint="Por ejemplo, si compraste dólares: salen pesos y entran dólares.">
            <MoneyInput value={toAmount} onChange={setToAmount} currency={toAcc!.currency} />
          </Field>
        )}
        {type !== 'transferencia' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Categoría">
              <CategorySelect value={categoryId} onChange={setCategoryId} kind={type} />
            </Field>
            <Field label="Cliente (opcional)">
              <ClientSelect value={clientId} onChange={setClientId} />
            </Field>
          </div>
        )}
        {type === 'transferencia' && (
          <Field label="Fecha">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        )}
        <Field label="Detalle">
          <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ej: honorarios balance 2025" />
        </Field>
      </div>
    </Modal>
  )
}

// ---------- Fijo (abono / gasto que se repite) ----------
const RuleForm = ({ spec, onClose }: { spec: { kind: CategoryKind; id?: string; clientId?: string; scenarioId?: string }; onClose: () => void }) => {
  const data = useData()
  const update = useStore((s) => s.update)
  const scenario = spec.scenarioId ? data.scenarios.find((s) => s.id === spec.scenarioId) : undefined
  const pool = scenario ? scenario.items : data.rules
  const existing = pool.find((r) => r.id === spec.id)
  const [r, setR] = useState<RecurringRule>(
    () => existing ?? { ...newRule(spec.kind, data.settings), clientId: spec.clientId, accountId: firstAccount(data.accounts) },
  )
  const set = (p: Partial<RecurringRule>) => setR((x) => ({ ...x, ...p }))
  const isIncome = r.kind === 'ingreso'

  const preview = useMemo(() => {
    const cm = currentMonth()
    return [0, 3, 6, 12].map((n) => {
      const [y, m] = cm.split('-').map(Number)
      const t = (y * 12 + m - 1 + n)
      const mk = `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
      return { n, amount: ruleAmountFor(r, mk, data.settings) }
    })
  }, [r, data.settings])

  const save = () => {
    if (!r.name.trim()) return toast('Poné un nombre', 'error')
    if (!r.amount) return toast('Poné un importe', 'error')
    let rule = r
    if (existing && existing.amount !== r.amount) rule = { ...r, baseMonth: currentMonth() > r.startMonth ? currentMonth() : r.startMonth }
    update((d) => {
      const list = spec.scenarioId ? d.scenarios.find((s) => s.id === spec.scenarioId)!.items : d.rules
      const i = list.findIndex((x) => x.id === rule.id)
      if (i >= 0) list[i] = rule
      else list.push(rule)
    })
    toast(existing ? 'Cambios guardados' : isIncome ? 'Ingreso fijo creado' : 'Gasto fijo creado')
    onClose()
  }

  const remove = () => {
    if (!confirm('¿Borrar este fijo? Lo que ya pagaste/cobraste queda registrado en los movimientos.')) return
    update((d) => {
      if (spec.scenarioId) {
        const s = d.scenarios.find((x) => x.id === spec.scenarioId)!
        s.items = s.items.filter((x) => x.id !== r.id)
      } else {
        d.rules = d.rules.filter((x) => x.id !== r.id)
        d.settlements = d.settlements.filter((s) => !s.occurrenceId.startsWith(`${r.id}:`) || s.movementId)
      }
    })
    toast('Borrado')
    onClose()
  }

  const title = scenario
    ? `${existing ? 'Editar' : 'Agregar'} ${isIncome ? 'ingreso' : 'gasto'} del escenario`
    : existing
      ? `Editar ${isIncome ? 'ingreso' : 'gasto'} fijo`
      : isIncome
        ? 'Nuevo ingreso fijo (abono)'
        : 'Nuevo gasto fijo'

  return (
    <Modal
      open
      onClose={onClose}
      wide
      title={title}
      footer={
        <>
          {existing && (
            <Button variant="ghost" icon={Trash2} className="mr-auto text-red-600" onClick={remove}>
              Borrar
            </Button>
          )}
          {existing && !scenario && (
            <Button variant="secondary" onClick={() => set({ active: !r.active })}>
              {r.active ? 'Pausar' : 'Reactivar'}
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button icon={Save} onClick={save}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="grid gap-4 md:grid-cols-2">
        {!scenario && !existing && (
          <Field label="Tipo" className="md:col-span-2">
            <Segmented
              value={r.kind}
              onChange={(k) => set({ kind: k, categoryId: undefined, increase: { ...r.increase, mode: k === 'gasto' ? 'general' : 'ninguno' } })}
              options={[
                { value: 'ingreso', label: '💰 Ingreso que se repite' },
                { value: 'gasto', label: '🧾 Gasto que se repite' },
              ]}
            />
          </Field>
        )}
        <Field label="Nombre" className="md:col-span-2">
          <Input value={r.name} onChange={(e) => set({ name: e.target.value })} placeholder={isIncome ? 'Ej: Abono mensual Panadería' : 'Ej: Alquiler oficina'} autoFocus />
        </Field>
        {isIncome && (
          <Field label="Cliente">
            <ClientSelect
              value={r.clientId}
              onChange={(v) => {
                const c = data.clients.find((x) => x.id === v)
                set({ clientId: v || undefined, name: r.name || (c ? `Abono ${c.name}` : '') })
              }}
            />
          </Field>
        )}
        <Field label="Categoría">
          <CategorySelect value={r.categoryId} onChange={(v) => set({ categoryId: v || undefined })} kind={r.kind} />
        </Field>
        <Field label="Importe actual">
          <div className="flex gap-2">
            <div className="flex-1">
              <MoneyInput value={r.amount} onChange={(v) => set({ amount: v })} currency={r.currency} allowNegative={!!scenario} />
            </div>
            <Select value={r.currency} onChange={(e) => set({ currency: e.target.value as Currency })} className="w-24">
              <option value="ARS">$</option>
              <option value="USD">US$</option>
            </Select>
          </div>
        </Field>
        <Field label="¿Cada cuánto?">
          <Select value={r.frequency} onChange={(e) => set({ frequency: e.target.value as Frequency })}>
            {Object.entries(FREQ_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={isIncome ? 'Día en que se cobra' : 'Día en que vence'}>
          <Input type="number" min={1} max={31} value={r.dueDay} onChange={(e) => set({ dueDay: Number(e.target.value) || 1 })} />
        </Field>
        <Field label={r.frequency === 'unica' ? 'Mes' : 'Desde el mes'}>
          <Input type="month" value={r.startMonth} onChange={(e) => set({ startMonth: e.target.value, baseMonth: existing ? r.baseMonth : e.target.value })} />
        </Field>
        {r.frequency !== 'unica' && (
          <Field label="Hasta el mes (opcional)" hint="Dejalo vacío si no tiene fin">
            <Input type="month" value={r.endMonth ?? ''} onChange={(e) => set({ endMonth: e.target.value || undefined })} />
          </Field>
        )}
        <Field label={isIncome ? 'Cuenta donde suele entrar' : 'Cuenta desde donde se paga'}>
          <AccountSelect value={r.accountId ?? ''} onChange={(v) => set({ accountId: v })} />
        </Field>

        {r.frequency !== 'unica' && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 md:col-span-2">
            <p className="mb-2 text-sm font-bold text-slate-700">📈 ¿Cómo aumenta?</p>
            <Segmented
              value={r.increase.mode}
              onChange={(mode) => set({ increase: { ...r.increase, mode } })}
              options={[
                { value: 'ninguno', label: 'Sigue igual' },
                { value: 'general', label: `Con la inflación (${data.settings.inflationMonthlyPct}%/mes)` },
                { value: 'propio', label: 'Aumento propio' },
              ]}
            />
            {r.increase.mode === 'propio' && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <Field label="Aumenta un (%)">
                  <Input type="number" step="0.5" value={r.increase.pct} onChange={(e) => set({ increase: { ...r.increase, pct: Number(e.target.value) } })} />
                </Field>
                <Field label="Cada (meses)">
                  <Input type="number" min={1} value={r.increase.everyMonths} onChange={(e) => set({ increase: { ...r.increase, everyMonths: Number(e.target.value) || 1 } })} />
                </Field>
              </div>
            )}
            <div className="mt-4 border-t border-slate-200 pt-3">
              <p className="mb-1 text-sm font-bold text-slate-700">📅 Aumentos que ya conozco</p>
              <p className="mb-2 text-xs text-slate-500">Ej: “desde enero el alquiler pasa a $ 1.000.000”. Desde ese mes el monto pasa a ser ese.</p>
              <div className="space-y-2">
                {(r.priceSteps ?? []).map((st, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="text-sm text-slate-500">Desde</span>
                    <Input
                      type="month"
                      value={st.from}
                      className="w-40 py-2"
                      onChange={(e) => set({ priceSteps: (r.priceSteps ?? []).map((x, j) => (j === i ? { ...x, from: e.target.value } : x)) })}
                    />
                    <span className="text-sm text-slate-500">pasa a</span>
                    <div className="flex-1">
                      <MoneyInput value={st.amount} currency={r.currency} onChange={(v) => set({ priceSteps: (r.priceSteps ?? []).map((x, j) => (j === i ? { ...x, amount: v } : x)) })} />
                    </div>
                    <button type="button" className="p-2 text-slate-400 hover:text-red-600" onClick={() => set({ priceSteps: (r.priceSteps ?? []).filter((_, j) => j !== i) })} aria-label="Quitar">
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="mt-2"
                onClick={() => {
                  const cm = currentMonth()
                  const [y, m] = cm.split('-').map(Number)
                  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`
                  set({ priceSteps: [...(r.priceSteps ?? []), { from: next, amount: r.amount }] })
                }}
              >
                + Agregar aumento
              </Button>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2 text-center">
              {preview.map((p) => (
                <div key={p.n} className="rounded-xl bg-white p-2">
                  <p className="text-[11px] font-semibold uppercase text-slate-400">{p.n === 0 ? 'Hoy' : `En ${p.n} meses`}</p>
                  <p className="text-sm font-bold tabular-nums text-slate-800">{money(p.amount, r.currency)}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {!scenario && (
          <Field label={isIncome ? 'Recordarme cobrar (días antes)' : 'Avisarme (días antes del vencimiento)'}>
            <Input type="number" min={0} value={r.alertDaysBefore} onChange={(e) => set({ alertDaysBefore: Number(e.target.value) })} />
          </Field>
        )}
        <Field label="Notas" className={scenario ? 'md:col-span-2' : ''}>
          <Input value={r.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} placeholder="Opcional" />
        </Field>
      </div>
    </Modal>
  )
}

// ---------- Marcar un fijo como pagado / cobrado ----------
const SettleForm = ({ spec, onClose }: { spec: { ruleId: string; month: string }; onClose: () => void }) => {
  const data = useData()
  const settle = useStore((s) => s.settleOccurrence)
  const rule = data.rules.find((r) => r.id === spec.ruleId)!
  const expected = ruleAmountFor(rule, spec.month, data.settings)
  const [amount, setAmount] = useState(expected)
  const due = dateInMonth(spec.month, rule.dueDay)
  const [date, setDate] = useState(today() < due && spec.month === currentMonth() ? today() : today())
  const [accountId, setAccountId] = useState(rule.accountId && data.accounts.some((a) => a.id === rule.accountId) ? rule.accountId : firstAccount(data.accounts))
  const isIncome = rule.kind === 'ingreso'
  return (
    <Modal
      open
      onClose={onClose}
      title={isIncome ? 'Registrar cobro' : 'Registrar pago'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant={isIncome ? 'success' : 'primary'}
            icon={Save}
            onClick={() => {
              if (!accountId) return toast('Elegí una cuenta', 'error')
              settle(rule, spec.month, { amount, date, accountId })
              toast(isIncome ? '¡Cobro registrado!' : 'Pago registrado')
              onClose()
            }}
          >
            {isIncome ? 'Ya lo cobré' : 'Ya lo pagué'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-2xl bg-slate-50 p-4">
          <p className="font-bold text-slate-800">{rule.name}</p>
          <p className="text-sm text-slate-500">
            {monthName(spec.month)} · {isIncome ? 'esperado' : 'previsto'} {money(expected, rule.currency)}
          </p>
        </div>
        <Field label={isIncome ? '¿Cuánto cobraste?' : '¿Cuánto pagaste?'} hint="Si fue distinto a lo previsto, corregilo acá.">
          <MoneyInput value={amount} onChange={setAmount} currency={rule.currency} autoFocus />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={isIncome ? '¿A qué cuenta entró?' : '¿De qué cuenta salió?'}>
            <AccountSelect value={accountId} onChange={setAccountId} />
          </Field>
          <Field label="Fecha">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
      </div>
    </Modal>
  )
}

// ---------- Me deben: pagué algo por un cliente ----------
const KIND_LABEL: Record<ReceivableKind, string> = {
  reintegro: '🧾 Lo pagué yo por el cliente',
  honorario: '💼 Honorario que no me pagó',
  otro: '📌 Otro',
}

const ReceivableForm = ({ spec, onClose }: { spec: { id?: string; clientId?: string }; onClose: () => void }) => {
  const data = useData()
  const { addReceivable, update, deleteReceivable } = useStore()
  const existing = data.receivables.find((r) => r.id === spec.id)
  const [kind, setKind] = useState<ReceivableKind>(existing?.kind ?? 'reintegro')
  const [clientId, setClientId] = useState(existing?.clientId ?? spec.clientId ?? '')
  const [description, setDescription] = useState(existing?.description ?? '')
  const [amount, setAmount] = useState(existing?.amount ?? 0)
  const [currency, setCurrency] = useState<Currency>(existing?.currency ?? 'ARS')
  const [date, setDate] = useState(existing?.date ?? today())
  const [payNow, setPayNow] = useState(true)
  const [accountId, setAccountId] = useState(existing?.paidFromAccountId ?? (firstAccount(data.accounts.filter((a) => a.type === 'banco')) || firstAccount(data.accounts)))
  const [customAlerts, setCustomAlerts] = useState(existing?.alertDays != null)
  const [alertDays, setAlertDays] = useState(existing?.alertDays ?? data.settings.defaultAlertDays)
  const [urgentDays, setUrgentDays] = useState(existing?.urgentDays ?? data.settings.defaultUrgentDays)
  const [notes, setNotes] = useState(existing?.notes ?? '')

  const save = () => {
    if (!clientId) return toast('Elegí el cliente', 'error')
    if (!description.trim()) return toast('Contá qué fue', 'error')
    if (!amount) return toast('Poné el importe', 'error')
    const base = {
      kind,
      clientId,
      description,
      amount,
      currency,
      date,
      paidFromAccountId: kind === 'reintegro' && payNow ? accountId : undefined,
      alertDays: customAlerts ? alertDays : undefined,
      urgentDays: customAlerts ? urgentDays : undefined,
      notes: notes || undefined,
    }
    if (existing) {
      update((d) => {
        const r = d.receivables.find((x) => x.id === existing.id)!
        Object.assign(r, { ...base, paidFromAccountId: r.paidFromAccountId })
        const mov = d.movements.find((m) => m.id === r.movementId)
        if (mov) Object.assign(mov, { amount, date, clientId, description: `Pagado por cuenta de cliente: ${description}` })
      })
      toast('Cambios guardados')
    } else {
      addReceivable(base, kind === 'reintegro' && payNow)
      toast('Anotado en "Me deben"')
    }
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={existing ? 'Editar lo que me deben' : 'Anotar algo que me deben'}
      footer={
        <>
          {existing && (
            <Button
              variant="ghost"
              icon={Trash2}
              className="mr-auto text-red-600"
              onClick={() => {
                if (confirm('¿Borrar esta deuda? También se borran el pago y los cobros vinculados.')) {
                  deleteReceivable(existing.id)
                  toast('Borrado')
                  onClose()
                }
              }}
            >
              Borrar
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button icon={Save} onClick={save} variant="warning">
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(KIND_LABEL) as ReceivableKind[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={clsx(
                'rounded-2xl border-2 p-3 text-left text-sm font-semibold transition',
                kind === k ? 'border-amber-500 bg-amber-50 text-amber-800' : 'border-slate-200 text-slate-600',
              )}
            >
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
        <Field label="Cliente">
          <ClientSelect value={clientId} onChange={setClientId} required />
        </Field>
        <Field label="¿Qué fue?">
          <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ej: VEP de Ganancias, sellado, tasa municipal…" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Importe">
            <div className="flex gap-2">
              <div className="flex-1">
                <MoneyInput value={amount} onChange={setAmount} currency={currency} />
              </div>
              <Select value={currency} onChange={(e) => setCurrency(e.target.value as Currency)} className="w-24">
                <option value="ARS">$</option>
                <option value="USD">US$</option>
              </Select>
            </div>
          </Field>
          <Field label="Fecha">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        {kind === 'reintegro' && !existing && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <Toggle checked={payNow} onChange={setPayNow} label="Lo pagué desde una cuenta del estudio (descontarlo del saldo)" />
            {payNow && (
              <div className="mt-3">
                <AccountSelect value={accountId} onChange={setAccountId} currency={currency} />
              </div>
            )}
          </div>
        )}
        <div className="rounded-2xl border border-slate-200 p-4">
          <Toggle
            checked={customAlerts}
            onChange={setCustomAlerts}
            label={
              <span>
                Configurar cuándo me avisa{' '}
                {!customAlerts && (
                  <span className="text-slate-400">
                    (por defecto: aviso a los {data.settings.defaultAlertDays} días, urgente a los {data.settings.defaultUrgentDays})
                  </span>
                )}
              </span>
            }
          />
          {customAlerts && (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Field label="🟡 Avisarme a los (días)">
                <Input type="number" min={0} value={alertDays} onChange={(e) => setAlertDays(Number(e.target.value))} />
              </Field>
              <Field label="🔴 Urgente a los (días)">
                <Input type="number" min={0} value={urgentDays} onChange={(e) => setUrgentDays(Number(e.target.value))} />
              </Field>
            </div>
          )}
        </div>
        <Field label="Notas">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opcional: nº de VEP, comprobante, etc." />
        </Field>
      </div>
    </Modal>
  )
}

// ---------- Cobrar una deuda (total o parcial) ----------
const PayReceivableForm = ({ id, onClose }: { id: string; onClose: () => void }) => {
  const data = useData()
  const { payReceivable, deleteReceivablePayment } = useStore()
  const r = data.receivables.find((x) => x.id === id) as Receivable | undefined
  const balance = r ? receivableBalance(r) : 0
  const [amount, setAmount] = useState(balance)
  const [date, setDate] = useState(today())
  const [accountId, setAccountId] = useState(firstAccount(data.accounts, r?.currency))
  if (!r) return null
  const client = data.clients.find((c) => c.id === r.clientId)
  return (
    <Modal
      open
      onClose={onClose}
      title="Registrar cobro"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="success"
            icon={Save}
            onClick={() => {
              if (!amount) return toast('Poné el importe', 'error')
              if (!accountId) return toast('Elegí una cuenta', 'error')
              if (amount > balance + 0.01 && !confirm('El importe es mayor a lo que debe. ¿Registrarlo igual?')) return
              payReceivable(r.id, { amount, date, accountId })
              toast(amount >= balance ? '¡Deuda saldada! 🎉' : 'Pago parcial registrado')
              onClose()
            }}
          >
            Registrar cobro
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-2xl bg-amber-50 p-4">
          <p className="font-bold text-slate-800">{client?.name}</p>
          <p className="text-sm text-slate-600">{r.description}</p>
          <p className="mt-1 text-sm">
            Total {money(r.amount, r.currency)} · <b>Debe {money(balance, r.currency)}</b>
          </p>
        </div>
        <Field label="¿Cuánto te pagó?" hint="Si te pagó una parte, poné solo esa parte y el resto sigue pendiente.">
          <MoneyInput value={amount} onChange={setAmount} currency={r.currency} autoFocus />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => setAmount(balance)}>
            Todo ({money(balance, r.currency)})
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setAmount(Math.round(balance / 2))}>
            La mitad
          </Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="¿A qué cuenta entró?">
            <AccountSelect value={accountId} onChange={setAccountId} />
          </Field>
          <Field label="Fecha">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        {r.payments.length > 0 && (
          <div>
            <p className="mb-2 text-sm font-semibold text-slate-700">Pagos anteriores</p>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {r.payments.map((p) => (
                <li key={p.id} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span>
                    {p.date.split('-').reverse().join('/')} · {data.accounts.find((a) => a.id === p.accountId)?.name}
                  </span>
                  <span className="flex items-center gap-2 font-semibold">
                    {money(p.amount, r.currency)}
                    <button
                      className="text-slate-400 hover:text-red-600"
                      onClick={() => confirm('¿Anular este pago?') && deleteReceivablePayment(r.id, p.id)}
                      aria-label="Anular pago"
                    >
                      <Trash2 size={15} />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  )
}

// ---------- Cuenta ----------
export const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: 'efectivo', label: '💵 Efectivo' },
  { value: 'banco', label: '🏦 Banco' },
  { value: 'billetera', label: '📱 Billetera virtual' },
  { value: 'inversion', label: '📈 Inversión / plazo fijo' },
  { value: 'otro', label: '📦 Otro' },
]
export const accountTypeLabel = (t: AccountType) => ACCOUNT_TYPES.find((x) => x.value === t)?.label ?? t

const COLORS = ['#0d273c', '#0f766e', '#16a34a', '#0284c7', '#0ea5e9', '#4f46e5', '#7c3aed', '#db2777', '#dc2626', '#ea580c', '#ca8a04', '#475569']

const AccountForm = ({ id, onClose }: { id?: string; onClose: () => void }) => {
  const data = useData()
  const update = useStore((s) => s.update)
  const existing = data.accounts.find((a) => a.id === id)
  const [a, setA] = useState<Account>(existing ?? { id: uid(), name: '', type: 'banco', currency: 'ARS', initialBalance: 0, color: COLORS[2] })
  const set = (p: Partial<Account>) => setA((x) => ({ ...x, ...p }))
  const current = existing ? accountBalance(data, existing) : a.initialBalance
  const [realBalance, setRealBalance] = useState(current)
  const used = data.movements.some((m) => m.accountId === id || m.toAccountId === id)
  return (
    <Modal
      open
      onClose={onClose}
      title={existing ? 'Editar cuenta' : 'Nueva cuenta'}
      footer={
        <>
          {existing && (
            <Button
              variant="ghost"
              icon={Trash2}
              className="mr-auto text-red-600"
              onClick={() => {
                if (used) {
                  if (!confirm('Esta cuenta tiene movimientos. La vamos a archivar (no se borra la historia). ¿Seguir?')) return
                  update((d) => {
                    d.accounts.find((x) => x.id === a.id)!.archived = true
                  })
                } else {
                  if (!confirm('¿Borrar la cuenta?')) return
                  update((d) => {
                    d.accounts = d.accounts.filter((x) => x.id !== a.id)
                  })
                }
                onClose()
              }}
            >
              {used ? 'Archivar' : 'Borrar'}
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            icon={Save}
            onClick={() => {
              if (!a.name.trim()) return toast('Poné un nombre', 'error')
              update((d) => {
                const i = d.accounts.findIndex((x) => x.id === a.id)
                const next = { ...a, initialBalance: existing ? a.initialBalance + (realBalance - current) : realBalance }
                if (i >= 0) d.accounts[i] = next
                else d.accounts.push(next)
              })
              toast('Cuenta guardada')
              onClose()
            }}
          >
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Nombre">
          <Input value={a.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ej: Banco Galicia cuenta corriente" autoFocus />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tipo">
            <Select value={a.type} onChange={(e) => set({ type: e.target.value as AccountType })}>
              {ACCOUNT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Moneda">
            <Select value={a.currency} onChange={(e) => set({ currency: e.target.value as Currency })} disabled={used}>
              <option value="ARS">Pesos ($)</option>
              <option value="USD">Dólares (US$)</option>
            </Select>
          </Field>
        </div>
        <Field label={existing ? 'Saldo real hoy' : 'Saldo actual'} hint={existing ? 'Si no coincide con el banco, corregilo acá y se ajusta solo.' : 'Cuánta plata hay hoy en esta cuenta.'}>
          <MoneyInput value={realBalance} onChange={setRealBalance} currency={a.currency} allowNegative />
        </Field>
        <Field label="Color">
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => set({ color: c })}
                className={clsx('h-9 w-9 rounded-full border-4 transition', a.color === c ? 'border-slate-800' : 'border-white shadow')}
                style={{ background: c }}
                aria-label={c}
              />
            ))}
          </div>
        </Field>
      </div>
    </Modal>
  )
}

// ---------- Cliente ----------
const ClientForm = ({ id, onClose }: { id?: string; onClose: () => void }) => {
  const data = useData()
  const update = useStore((s) => s.update)
  const existing = data.clients.find((c) => c.id === id)
  const [c, setC] = useState<Client>(existing ?? { id: uid(), name: '' })
  const set = (p: Partial<Client>) => setC((x) => ({ ...x, ...p }))
  return (
    <Modal
      open
      onClose={onClose}
      title={existing ? 'Editar cliente' : 'Nuevo cliente'}
      footer={
        <>
          {existing && (
            <Button
              variant="ghost"
              className="mr-auto"
              onClick={() => {
                update((d) => {
                  const x = d.clients.find((y) => y.id === c.id)!
                  x.archived = !x.archived
                })
                toast(existing.archived ? 'Cliente reactivado' : 'Cliente archivado')
                onClose()
              }}
            >
              {existing.archived ? 'Reactivar' : 'Archivar'}
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            icon={Save}
            onClick={() => {
              if (!c.name.trim()) return toast('Poné el nombre', 'error')
              update((d) => {
                const i = d.clients.findIndex((x) => x.id === c.id)
                if (i >= 0) d.clients[i] = c
                else d.clients.push(c)
              })
              toast('Cliente guardado')
              onClose()
            }}
          >
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Nombre o razón social">
          <Input value={c.name} onChange={(e) => set({ name: e.target.value })} autoFocus />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="CUIT">
            <Input value={c.cuit ?? ''} onChange={(e) => set({ cuit: e.target.value })} placeholder="20-12345678-9" />
          </Field>
          <Field label="WhatsApp / Teléfono" hint="Con código de área, ej: 3815551234">
            <Input value={c.phone ?? ''} onChange={(e) => set({ phone: e.target.value })} inputMode="tel" />
          </Field>
        </div>
        <Field label="Email">
          <Input type="email" value={c.email ?? ''} onChange={(e) => set({ email: e.target.value })} />
        </Field>
        <Field label="Notas">
          <Textarea value={c.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
        </Field>
      </div>
    </Modal>
  )
}

// ---------- Categoría ----------
const CategoryForm = ({ id, kind, onClose }: { id?: string; kind?: CategoryKind; onClose: () => void }) => {
  const data = useData()
  const update = useStore((s) => s.update)
  const existing = data.categories.find((c) => c.id === id)
  const [c, setC] = useState<Category>(existing ?? { id: uid(), name: '', kind: kind ?? 'gasto', icon: 'more', color: COLORS[0] })
  const set = (p: Partial<Category>) => setC((x) => ({ ...x, ...p }))
  return (
    <Modal
      open
      onClose={onClose}
      title={existing ? 'Editar categoría' : 'Nueva categoría'}
      footer={
        <>
          {existing && !existing.system && (
            <Button
              variant="ghost"
              icon={Trash2}
              className="mr-auto text-red-600"
              onClick={() => {
                if (!confirm('¿Borrar la categoría? Los movimientos quedan "sin categoría".')) return
                update((d) => {
                  d.categories = d.categories.filter((x) => x.id !== c.id)
                  d.movements.forEach((m) => m.categoryId === c.id && (m.categoryId = undefined))
                  d.rules.forEach((m) => m.categoryId === c.id && (m.categoryId = undefined))
                })
                onClose()
              }}
            >
              Borrar
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            icon={Save}
            onClick={() => {
              if (!c.name.trim()) return toast('Poné un nombre', 'error')
              update((d) => {
                const i = d.categories.findIndex((x) => x.id === c.id)
                if (i >= 0) d.categories[i] = c
                else d.categories.push(c)
              })
              onClose()
            }}
          >
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Nombre">
          <Input value={c.name} onChange={(e) => set({ name: e.target.value })} autoFocus />
        </Field>
        {!existing && (
          <Field label="Tipo">
            <Segmented value={c.kind} onChange={(k) => set({ kind: k })} options={[{ value: 'ingreso', label: 'Ingreso' }, { value: 'gasto', label: 'Gasto' }]} />
          </Field>
        )}
        <Field label="Ícono">
          <div className="flex flex-wrap gap-2">
            {Object.keys(CATEGORY_ICONS).map((k) => (
              <button key={k} type="button" onClick={() => set({ icon: k })} className={clsx('rounded-xl border-2', c.icon === k ? 'border-slate-800' : 'border-transparent')}>
                <CatIcon icon={k} color={c.color} size={18} />
              </button>
            ))}
          </div>
        </Field>
        <Field label="Color">
          <div className="flex flex-wrap gap-2">
            {COLORS.map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => set({ color: col })}
                className={clsx('h-9 w-9 rounded-full border-4', c.color === col ? 'border-slate-800' : 'border-white shadow')}
                style={{ background: col }}
              />
            ))}
          </div>
        </Field>
      </div>
    </Modal>
  )
}
