// Motor de cálculo: saldos, vencimientos, deudas, alertas y proyección.
import type {
  Account,
  AppData,
  Currency,
  DateStr,
  Frequency,
  MonthKey,
  Receivable,
  RecurringRule,
  Settings,
  UsdRate,
} from './types'
import {
  addMonths,
  currentMonth,
  dateInMonth,
  daysBetween,
  diffMonths,
  monthName,
  monthOf,
  round2,
  sum,
  today,
} from './utils'

export const FREQ_STEP: Record<Frequency, number> = {
  unica: 0,
  mensual: 1,
  bimestral: 2,
  trimestral: 3,
  cuatrimestral: 4,
  semestral: 6,
  anual: 12,
}

export const FREQ_LABEL: Record<Frequency, string> = {
  unica: 'Una sola vez',
  mensual: 'Todos los meses',
  bimestral: 'Cada 2 meses',
  trimestral: 'Cada 3 meses',
  cuatrimestral: 'Cada 4 meses',
  semestral: 'Cada 6 meses',
  anual: 'Una vez al año',
}

// ---------- Cotización ----------
export const usdRate = (settings: Settings, rates: UsdRate[]) => {
  if (settings.usdRateType === 'manual') return settings.manualUsdRate || 0
  const r = rates.find((x) => x.casa === settings.usdRateType)
  return r?.venta || settings.manualUsdRate || 0
}

export const toARS = (amount: number, currency: Currency, rate: number) =>
  currency === 'USD' ? amount * rate : amount

// ---------- Cuentas ----------
export const accountBalance = (data: AppData, acc: Account, upTo?: DateStr) => {
  let b = acc.initialBalance
  for (const m of data.movements) {
    if (upTo && m.date > upTo) continue
    if (m.type === 'ingreso' && m.accountId === acc.id) b += m.amount
    else if (m.type === 'gasto' && m.accountId === acc.id) b -= m.amount
    else if (m.type === 'transferencia') {
      if (m.accountId === acc.id) b -= m.amount
      if (m.toAccountId === acc.id) b += m.toAmount ?? m.amount
    }
  }
  return round2(b)
}

export const liquidity = (data: AppData) => {
  const rate = usdRate(data.settings, data.usdRates)
  const accounts = data.accounts.filter((a) => !a.archived)
  const balances = accounts.map((a) => ({ account: a, balance: accountBalance(data, a) }))
  const ars = sum(balances.filter((b) => b.account.currency === 'ARS').map((b) => b.balance))
  const usd = sum(balances.filter((b) => b.account.currency === 'USD').map((b) => b.balance))
  return { balances, ars, usd, rate, totalARS: ars + usd * rate }
}

// ---------- Reglas recurrentes ----------
export const occursIn = (rule: RecurringRule, m: MonthKey) => {
  if (m < rule.startMonth) return false
  if (rule.endMonth && m > rule.endMonth) return false
  const step = FREQ_STEP[rule.frequency]
  if (step === 0) return m === rule.startMonth
  return diffMonths(rule.startMonth, m) % step === 0
}

/** Monto y mes base vigentes para un mes, teniendo en cuenta los cambios de precio programados */
const baseFor = (rule: RecurringRule, m: MonthKey) => {
  let amount = rule.amount
  let base = rule.baseMonth || rule.startMonth
  for (const st of [...(rule.priceSteps ?? [])].sort((a, b) => a.from.localeCompare(b.from))) {
    if (st.from <= m && st.from >= base) {
      amount = st.amount
      base = st.from
    }
  }
  return { amount, base }
}

export const ruleAmountFor = (rule: RecurringRule, m: MonthKey, settings: Settings) => {
  const { amount, base } = baseFor(rule, m)
  const d = diffMonths(base, m)
  if (d <= 0) return amount
  const inc = rule.increase
  if (inc.mode === 'propio' && inc.pct && inc.everyMonths > 0) {
    const steps = Math.floor(d / inc.everyMonths)
    return round2(amount * Math.pow(1 + inc.pct / 100, steps))
  }
  if (inc.mode === 'general') {
    // Solo se ajusta hacia el futuro: desde el mes actual en adelante
    const fromNow = diffMonths(maxMonth(base, currentMonth()), m)
    if (fromNow <= 0) return amount
    return round2(amount * Math.pow(1 + settings.inflationMonthlyPct / 100, fromNow))
  }
  return amount
}

export const nextIncreaseMonth = (rule: RecurringRule): MonthKey | undefined => {
  const cm = currentMonth()
  const candidates: MonthKey[] = (rule.priceSteps ?? []).map((s) => s.from).filter((f) => f > cm)
  const inc = rule.increase
  if (inc.mode === 'propio' && inc.everyMonths) {
    const { base } = baseFor(rule, cm)
    let m = addMonths(base, inc.everyMonths)
    while (m <= cm) m = addMonths(m, inc.everyMonths)
    candidates.push(m)
  }
  return candidates.sort()[0]
}

const maxMonth = (a: MonthKey, b: MonthKey) => (a > b ? a : b)

export const occurrenceId = (ruleId: string, m: MonthKey) => `${ruleId}:${m}`

export interface Occurrence {
  id: string
  rule: RecurringRule
  month: MonthKey
  dueDate: DateStr
  amount: number
  status: 'pendiente' | 'hecho' | 'omitido' | 'facturado'
  receivableId?: string
  paidAmount?: number
  paidDate?: DateStr
  movementId?: string
  alert: AlertLevel
  daysToDue: number
}

export type AlertLevel = 'ok' | 'proximo' | 'aviso' | 'urgente' | 'hecho'

export const occurrencesInRange = (
  data: AppData,
  rules: RecurringRule[],
  from: MonthKey,
  to: MonthKey,
): Occurrence[] => {
  const settled = new Map(data.settlements.map((s) => [s.occurrenceId, s]))
  const t = today()
  const out: Occurrence[] = []
  for (const rule of rules) {
    if (!rule.active) continue
    for (let m = maxMonth(from, rule.startMonth); m <= to; m = addMonths(m, 1)) {
      if (rule.endMonth && m > rule.endMonth) break
      if (!occursIn(rule, m)) continue
      const id = occurrenceId(rule.id, m)
      const s = settled.get(id)
      const dueDate = dateInMonth(m, rule.dueDay)
      const daysToDue = daysBetween(t, dueDate)
      let alert: AlertLevel = 'ok'
      if (s) alert = 'hecho'
      else if (daysToDue < 0) alert = 'urgente'
      else if (daysToDue <= rule.alertDaysBefore) alert = 'aviso'
      else if (daysToDue <= rule.alertDaysBefore + 7) alert = 'proximo'
      out.push({
        id,
        rule,
        month: m,
        dueDate,
        amount: ruleAmountFor(rule, m, data.settings),
        status: s ? s.status : 'pendiente',
        paidAmount: s?.amount,
        paidDate: s?.date,
        movementId: s?.movementId,
        receivableId: s?.receivableId,
        alert,
        daysToDue,
      })
    }
  }
  return out.sort((a, b) => a.dueDate.localeCompare(b.dueDate))
}

/** Gastos fijos pendientes desde el inicio del control hasta `monthsAhead` meses adelante. */
export const pendingExpenses = (data: AppData, monthsAhead = 1) => {
  const rules = data.rules.filter((r) => r.kind === 'gasto')
  return occurrencesInRange(
    data,
    rules,
    data.settings.trackingStartMonth,
    addMonths(currentMonth(), monthsAhead),
  ).filter((o) => o.status === 'pendiente')
}

/** Ingresos esperados (abonos) pendientes. */
export const pendingIncomes = (data: AppData, monthsAhead = 1) => {
  const rules = data.rules.filter((r) => r.kind === 'ingreso')
  return occurrencesInRange(
    data,
    rules,
    data.settings.trackingStartMonth,
    addMonths(currentMonth(), monthsAhead),
  ).filter((o) => o.status === 'pendiente')
}

// ---------- Me deben ----------
export interface DebtItem {
  key: string
  source: 'receivable' | 'abono'
  clientId?: string
  kind: 'reintegro' | 'honorario' | 'otro'
  date: DateStr
  description: string
  amount: number
  paid: number
  balance: number
  currency: Currency
  days: number
  level: 'pendiente' | 'aviso' | 'urgente'
  alertDays: number
  urgentDays: number
  receivable?: Receivable
  occurrence?: Occurrence
}

export const receivablePaid = (r: Receivable) => round2(sum(r.payments.map((p) => p.amount)))
export const receivableBalance = (r: Receivable) => round2(r.amount - receivablePaid(r))

const debtLevel = (days: number, alertDays: number, urgentDays: number): DebtItem['level'] =>
  days >= urgentDays ? 'urgente' : days >= alertDays ? 'aviso' : 'pendiente'

export const debts = (data: AppData): DebtItem[] => {
  const s = data.settings
  const t = today()
  const items: DebtItem[] = []
  for (const r of data.receivables) {
    const balance = receivableBalance(r)
    if (balance <= 0.009) continue
    const alertDays = r.alertDays ?? s.defaultAlertDays
    const urgentDays = r.urgentDays ?? s.defaultUrgentDays
    const days = daysBetween(r.date, t)
    items.push({
      key: r.id,
      source: 'receivable',
      clientId: r.clientId,
      kind: r.kind,
      date: r.date,
      description: r.description,
      amount: r.amount,
      paid: receivablePaid(r),
      balance,
      currency: r.currency,
      days,
      level: debtLevel(days, alertDays, urgentDays),
      alertDays,
      urgentDays,
      receivable: r,
    })
  }
  // Abonos vencidos y no cobrados → honorarios adeudados
  for (const o of pendingIncomes(data, 0)) {
    if (o.daysToDue >= 0) continue
    const days = -o.daysToDue
    items.push({
      key: o.id,
      source: 'abono',
      clientId: o.rule.clientId,
      kind: 'honorario',
      date: o.dueDate,
      description: `${o.rule.name} (${monthName(o.month)})`,
      amount: o.amount,
      paid: 0,
      balance: o.amount,
      currency: o.rule.currency,
      days,
      level: debtLevel(days, s.defaultAlertDays, s.defaultUrgentDays),
      alertDays: s.defaultAlertDays,
      urgentDays: s.defaultUrgentDays,
      occurrence: o,
    })
  }
  return items.sort((a, b) => b.days - a.days)
}

export const debtsByClient = (data: AppData) => {
  const rate = usdRate(data.settings, data.usdRates)
  const map = new Map<string, { clientId: string; items: DebtItem[]; totalARS: number; worst: DebtItem['level'] }>()
  const rank = { pendiente: 0, aviso: 1, urgente: 2 }
  for (const d of debts(data)) {
    const k = d.clientId || 'sin-cliente'
    const g = map.get(k) ?? { clientId: k, items: [], totalARS: 0, worst: 'pendiente' as DebtItem['level'] }
    g.items.push(d)
    g.totalARS += toARS(d.balance, d.currency, rate)
    if (rank[d.level] > rank[g.worst]) g.worst = d.level
    map.set(k, g)
  }
  return [...map.values()].sort((a, b) => rank[b.worst] - rank[a.worst] || b.totalARS - a.totalARS)
}

// ---------- Proyección ----------
export interface ProjectionOptions {
  months: number
  includeDebts: boolean // suponer que cobro lo que me deben el mes próximo
  includeScenarios: boolean
  inflationOverride?: number
}

export interface ProjectionLine {
  label: string
  kind: 'ingreso' | 'gasto'
  categoryId?: string
  amount: number
  source: 'fijo' | 'atrasado' | 'deuda' | 'escenario'
}

export interface ProjectionMonth {
  month: MonthKey
  opening: number
  incomes: number
  expenses: number
  net: number
  closing: number
  lines: ProjectionLine[]
}

export const project = (data: AppData, opts: ProjectionOptions): ProjectionMonth[] => {
  const settings: Settings =
    opts.inflationOverride != null ? { ...data.settings, inflationMonthlyPct: opts.inflationOverride } : data.settings
  const d: AppData = { ...data, settings }
  const rate = usdRate(settings, data.usdRates)
  const cm = currentMonth()
  const last = addMonths(cm, opts.months - 1)
  let balance = liquidity(d).totalARS

  const baseRules = data.rules
  const scenarioRules = opts.includeScenarios
    ? data.scenarios.filter((s) => s.active).flatMap((s) => s.items.map((i) => ({ ...i, active: true })))
    : []
  const scenarioIds = new Set(scenarioRules.map((r) => r.id))
  const occ = occurrencesInRange(d, [...baseRules, ...scenarioRules], settings.trackingStartMonth, last).filter(
    (o) => o.status === 'pendiente',
  )

  const months: ProjectionMonth[] = []
  for (let i = 0; i < opts.months; i++) {
    const m = addMonths(cm, i)
    const lines: ProjectionLine[] = []
    for (const o of occ) {
      const isOverdue = o.month < cm
      if (!(o.month === m || (i === 0 && isOverdue))) continue
      // los abonos atrasados se cuentan como deuda (ver includeDebts)
      if (isOverdue && o.rule.kind === 'ingreso') {
        if (!opts.includeDebts) continue
      }
      lines.push({
        label: o.rule.name,
        kind: o.rule.kind,
        categoryId: o.rule.categoryId,
        amount: toARS(o.amount, o.rule.currency, rate),
        source: scenarioIds.has(o.rule.id) ? 'escenario' : isOverdue ? 'atrasado' : 'fijo',
      })
    }
    // Lo facturado/pagado por clientes hace poco se espera cobrar este mes;
    // lo atrasado solo si se pide suponer que se cobra (el mes siguiente).
    const recv = data.receivables.filter((r) => receivableBalance(r) > 0)
    for (const r of recv) {
      const recent = daysBetween(r.date, today()) < (r.alertDays ?? settings.defaultAlertDays)
      const target = recent ? 0 : opts.includeDebts ? Math.min(1, opts.months - 1) : -1
      if (target !== i) continue
      lines.push({
        label: `${recent ? 'A cobrar' : 'Cobro atrasado'}: ${r.description}`,
        kind: 'ingreso',
        amount: toARS(receivableBalance(r), r.currency, rate),
        source: 'deuda',
      })
    }
    const incomes = sum(lines.filter((l) => l.kind === 'ingreso').map((l) => l.amount))
    const expenses = sum(lines.filter((l) => l.kind === 'gasto').map((l) => l.amount))
    const opening = balance
    balance = opening + incomes - expenses
    months.push({ month: m, opening, incomes, expenses, net: incomes - expenses, closing: balance, lines })
  }
  return months
}

export const groupProjection = (months: ProjectionMonth[], size: number) => {
  if (size <= 1) return months.map((m) => ({ ...m, label: m.month, months: [m.month] }))
  const out: (ProjectionMonth & { label: string; months: MonthKey[] })[] = []
  for (let i = 0; i < months.length; i += size) {
    const chunk = months.slice(i, i + size)
    out.push({
      month: chunk[0].month,
      label: chunk[0].month,
      months: chunk.map((c) => c.month),
      opening: chunk[0].opening,
      closing: chunk[chunk.length - 1].closing,
      incomes: sum(chunk.map((c) => c.incomes)),
      expenses: sum(chunk.map((c) => c.expenses)),
      net: sum(chunk.map((c) => c.net)),
      lines: chunk.flatMap((c) => c.lines),
    })
  }
  return out
}

// ---------- Real (histórico) ----------
export const actualByMonth = (data: AppData, from: MonthKey, to: MonthKey) => {
  const rate = usdRate(data.settings, data.usdRates)
  const accCur = new Map(data.accounts.map((a) => [a.id, a.currency]))
  const out: { month: MonthKey; incomes: number; expenses: number; net: number }[] = []
  for (let m = from; m <= to; m = addMonths(m, 1)) {
    const ms = data.movements.filter((x) => monthOf(x.date) === m)
    const conv = (x: (typeof ms)[number]) => toARS(x.amount, accCur.get(x.accountId) ?? 'ARS', rate)
    const incomes = sum(ms.filter((x) => x.type === 'ingreso').map(conv))
    const expenses = sum(ms.filter((x) => x.type === 'gasto').map(conv))
    out.push({ month: m, incomes, expenses, net: incomes - expenses })
  }
  return out
}

// ---------- Alertas para el inicio ----------
export interface AlertItem {
  id: string
  level: 'aviso' | 'urgente' | 'proximo'
  title: string
  detail: string
  amount: number
  currency: Currency
  target: string // ruta a la que lleva
}

export const alerts = (data: AppData): AlertItem[] => {
  const out: AlertItem[] = []
  for (const o of pendingExpenses(data, 1)) {
    if (o.alert === 'ok') continue
    out.push({
      id: o.id,
      level: o.alert === 'urgente' ? 'urgente' : o.alert === 'aviso' ? 'aviso' : 'proximo',
      title: o.daysToDue < 0 ? `Vencido: ${o.rule.name}` : `Vence ${o.rule.name}`,
      detail: o.dueDate,
      amount: o.amount,
      currency: o.rule.currency,
      target: 'gastos',
    })
  }
  for (const d of debts(data)) {
    if (d.level === 'pendiente') continue
    const client = data.clients.find((c) => c.id === d.clientId)
    out.push({
      id: d.key,
      level: d.level,
      title: `Te debe ${client?.name ?? 'un cliente'}`,
      detail: d.description,
      amount: d.balance,
      currency: d.currency,
      target: 'medeben',
    })
  }
  const rank = { urgente: 0, aviso: 1, proximo: 2 }
  return out.sort((a, b) => rank[a.level] - rank[b.level])
}
