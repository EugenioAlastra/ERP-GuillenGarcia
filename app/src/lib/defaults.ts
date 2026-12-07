import type { AppData, Category, Receivable, RecurringRule, Settings } from './types'
import { addMonths, currentMonth, dateInMonth, today, uid } from './utils'

export const DATA_VERSION = 2

export const SYS = {
  honorarios: 'cat-honorarios',
  comisiones: 'cat-comisiones',
  reintegros: 'cat-reintegros',
  otrosIngresos: 'cat-otros-ingresos',
  porCliente: 'cat-por-cliente',
  otrosGastos: 'cat-otros-gastos',
}

export const defaultCategories = (): Category[] => [
  { id: SYS.honorarios, name: 'Honorarios / Abonos', kind: 'ingreso', icon: 'briefcase', color: '#059669', system: true },
  { id: SYS.comisiones, name: 'Comisiones (aseguradoras)', kind: 'ingreso', icon: 'award', color: '#0891b2', system: true },
  { id: 'cat-balances', name: 'Balances', kind: 'ingreso', icon: 'file-text', color: '#0d9488' },
  { id: 'cat-trabajos', name: 'Trabajos puntuales', kind: 'ingreso', icon: 'tools', color: '#16a34a' },
  { id: SYS.reintegros, name: 'Reintegros de clientes', kind: 'ingreso', icon: 'undo', color: '#0284c7', system: true },
  { id: SYS.otrosIngresos, name: 'Otros ingresos', kind: 'ingreso', icon: 'plus-circle', color: '#65a30d', system: true },
  { id: 'cat-alquiler', name: 'Alquiler', kind: 'gasto', icon: 'home', color: '#dc2626' },
  { id: 'cat-sueldos', name: 'Sueldos y honorarios del equipo', kind: 'gasto', icon: 'users', color: '#ea580c' },
  { id: 'cat-cargas', name: 'Cargas sociales', kind: 'gasto', icon: 'landmark', color: '#d97706' },
  { id: 'cat-servicios', name: 'Servicios (luz, gas, agua)', kind: 'gasto', icon: 'zap', color: '#ca8a04' },
  { id: 'cat-internet', name: 'Internet y teléfono', kind: 'gasto', icon: 'wifi', color: '#7c3aed' },
  { id: 'cat-software', name: 'Sistemas y actualizaciones', kind: 'gasto', icon: 'monitor', color: '#4f46e5' },
  { id: 'cat-limpieza', name: 'Limpieza', kind: 'gasto', icon: 'health', color: '#0ea5e9' },
  { id: 'cat-libreria', name: 'Útiles y librería', kind: 'gasto', icon: 'pencil', color: '#0891b2' },
  { id: 'cat-iibb', name: 'Ingresos Brutos', kind: 'gasto', icon: 'receipt', color: '#be123c' },
  { id: 'cat-impuestos', name: 'Otros impuestos propios', kind: 'gasto', icon: 'receipt', color: '#9f1239' },
  { id: 'cat-consejo', name: 'Consejo profesional', kind: 'gasto', icon: 'award', color: '#9333ea' },
  { id: 'cat-movilidad', name: 'Movilidad y viáticos', kind: 'gasto', icon: 'car', color: '#475569' },
  { id: 'cat-bancarios', name: 'Gastos bancarios', kind: 'gasto', icon: 'credit-card', color: '#64748b' },
  { id: SYS.porCliente, name: 'Pagos por cuenta de clientes', kind: 'gasto', icon: 'hand-coins', color: '#f59e0b', system: true },
  { id: SYS.otrosGastos, name: 'Otros gastos', kind: 'gasto', icon: 'more', color: '#94a3b8', system: true },
]

export const defaultSettings = (): Settings => ({
  studioName: 'Estudio Contable',
  ownerName: '',
  inflationMonthlyPct: 2.5,
  usdRateType: 'blue',
  manualUsdRate: 1200,
  defaultAlertDays: 15,
  defaultUrgentDays: 30,
  defaultExpenseAlertDays: 5,
  trackingStartMonth: currentMonth(),
  whatsappTemplate:
    'Hola {cliente}! Te escribo del {estudio}. Te paso el detalle de lo pendiente:\n{detalle}\nTotal: {total}\nCuando puedas me avisás. ¡Gracias!',
  notifyDevice: false,
})

export const emptyData = (): AppData => ({
  version: DATA_VERSION,
  accounts: [{ id: uid(), name: 'Efectivo', type: 'efectivo', currency: 'ARS', initialBalance: 0, color: '#16a34a' }],
  clients: [],
  categories: defaultCategories(),
  movements: [],
  rules: [],
  settlements: [],
  receivables: [],
  invoices: [],
  scenarios: [],
  settings: defaultSettings(),
  usdRates: [],
  updatedAt: new Date().toISOString(),
})

export const newRule = (kind: 'ingreso' | 'gasto', settings: Settings): RecurringRule => ({
  id: uid(),
  kind,
  name: '',
  amount: 0,
  currency: 'ARS',
  categoryId: kind === 'ingreso' ? SYS.honorarios : undefined,
  frequency: 'mensual',
  dueDay: 10,
  startMonth: currentMonth(),
  baseMonth: currentMonth(),
  increase: { mode: kind === 'gasto' ? 'general' : 'ninguno', pct: 0, everyMonths: 3 },
  alertDaysBefore: settings.defaultExpenseAlertDays,
  active: true,
  priceSteps: [],
})

const addDaysStr = (d: string, n: number) => {
  const [y, m, day] = d.split('-').map(Number)
  const x = new Date(y, m - 1, day + n)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

// ---------- Datos de ejemplo para la demo (todos ficticios) ----------
export const demoData = (): AppData => {
  const d = emptyData()
  const cm = currentMonth()
  const pm = addMonths(cm, -1)
  const ppm = addMonths(cm, -2)
  const nm = addMonths(cm, 1)
  const t = today()
  d.isDemo = true
  d.settings.studioName = 'Estudio Contable (demo)'
  d.settings.trackingStartMonth = ppm

  const efectivo = d.accounts[0]
  efectivo.initialBalance = 420000
  const galicia = { id: uid(), name: 'Banco Galicia', type: 'banco' as const, currency: 'ARS' as const, initialBalance: 1800000, color: '#ea580c' }
  const nacion = { id: uid(), name: 'Banco Nación', type: 'banco' as const, currency: 'ARS' as const, initialBalance: 3100000, color: '#0369a1' }
  const mp = { id: uid(), name: 'Mercado Pago', type: 'billetera' as const, currency: 'ARS' as const, initialBalance: 760000, color: '#0ea5e9' }
  const usd = { id: uid(), name: 'Dólares (caja fuerte)', type: 'efectivo' as const, currency: 'USD' as const, initialBalance: 4200, color: '#15803d' }
  d.accounts.push(galicia, nacion, mp, usd)

  // Clientes ficticios
  type C = [string, string, string]
  const list: C[] = [
    ['Aseguradora del Sur S.A.', '30-70000001-1', '5492615550001'],
    ['La Previsora Cooperativa de Seguros', '30-70000002-2', '5492615550002'],
    ['Mutual Andina de Seguros', '30-70000003-3', '5492615550003'],
    ['Software Andino S.R.L.', '30-70000004-4', '5492615550004'],
    ['Bodega Los Álamos S.A.', '30-70000005-5', '5492615550005'],
    ['Distribuidora Cuyo S.R.L.', '30-70000006-6', '5492615550006'],
    ['Clínica del Valle S.A.', '30-70000007-7', '5492615550007'],
    ['Agro Uco S.R.L.', '30-70000008-8', '5492615550008'],
    ['Textil Mendoza S.A.', '30-70000009-9', '5492615550009'],
    ['Transportes Ruta 40 S.A.S.', '30-70000010-0', '5492615550010'],
    ['Consultora Tándem S.A.', '30-70000011-1', '5492615550011'],
    ['Pérez Juan Carlos', '20-20000012-2', '5492615550012'],
    ['Gómez María Laura', '27-20000013-3', '5492615550013'],
  ]
  d.clients = list.map(([name, cuit, phone]) => ({ id: uid(), name, cuit, phone }))
  const cl = (i: number) => d.clients[i]

  const ingreso = (name: string, amount: number, categoryId: string, extra: Partial<RecurringRule> = {}): RecurringRule => ({
    ...newRule('ingreso', d.settings),
    name,
    amount,
    categoryId,
    dueDay: 5,
    startMonth: ppm,
    baseMonth: ppm,
    accountId: galicia.id,
    increase: { mode: 'ninguno', pct: 0, everyMonths: 3 },
    ...extra,
  })
  const gasto = (name: string, categoryId: string, amount: number, dueDay: number, next?: number, extra: Partial<RecurringRule> = {}): RecurringRule => ({
    ...newRule('gasto', d.settings),
    name,
    categoryId,
    amount,
    dueDay,
    startMonth: ppm,
    baseMonth: ppm,
    accountId: galicia.id,
    increase: { mode: 'general', pct: 0, everyMonths: 1 },
    priceSteps: next ? [{ from: nm, amount: next }] : [],
    ...extra,
  })

  const abono = (i: number, amount: number, inc?: Partial<RecurringRule['increase']>) =>
    ingreso(`Abono ${cl(i).name}`, amount, SYS.honorarios, { clientId: cl(i).id, increase: { mode: 'ninguno', pct: 0, everyMonths: 3, ...inc } })

  const rIngresos = [
    ingreso('Comisiones Aseguradora del Sur', 3400000, SYS.comisiones, { clientId: cl(0).id, increase: { mode: 'general', pct: 0, everyMonths: 1 }, dueDay: 15 }),
    ingreso('Comisiones La Previsora', 1500000, SYS.comisiones, { clientId: cl(1).id, increase: { mode: 'general', pct: 0, everyMonths: 1 }, dueDay: 15 }),
    ingreso('Comisiones Mutual Andina', 420000, SYS.comisiones, { clientId: cl(2).id, increase: { mode: 'general', pct: 0, everyMonths: 1 }, dueDay: 15 }),
    abono(3, 2050000, { mode: 'propio', pct: 8, everyMonths: 3 }),
    abono(4, 1650000, { mode: 'propio', pct: 6, everyMonths: 2 }),
    abono(5, 980000),
    abono(6, 820000, { mode: 'general' }),
    abono(7, 1100000, { mode: 'propio', pct: 5, everyMonths: 2 }),
    abono(8, 340000),
    abono(9, 520000),
    abono(10, 1400000, { mode: 'propio', pct: 3, everyMonths: 1 }),
    abono(11, 410000),
    abono(12, 380000),
    ingreso('Balances (cuota mensual)', 1600000, 'cat-balances'),
    ingreso('Personas físicas (varios)', 450000, SYS.otrosIngresos, { accountId: mp.id }),
  ]
  const rGastos = [
    gasto('Alquiler', 'cat-alquiler', 820000, 10, 950000, { increase: { mode: 'ninguno', pct: 0, everyMonths: 1 } }),
    gasto('Sueldo Carla', 'cat-sueldos', 1150000, 5, 1250000),
    gasto('Sueldo Diego', 'cat-sueldos', 1050000, 5, 1100000),
    gasto('Sueldo Paula', 'cat-sueldos', 950000, 5, 1000000),
    gasto('Sueldo Tomás (medio día)', 'cat-sueldos', 780000, 5),
    gasto('Sueldo Sofía', 'cat-sueldos', 700000, 5, 760000),
    gasto('Honorarios Julián', 'cat-sueldos', 450000, 5),
    gasto('Cargas sociales (F.931)', 'cat-cargas', 1250000, 11),
    gasto('Teléfono', 'cat-internet', 28000, 15, 36000),
    gasto('Internet', 'cat-internet', 80000, 15),
    gasto('Gas', 'cat-servicios', 30000, 18, 34000),
    gasto('Luz', 'cat-servicios', 72000, 18, 90000),
    gasto('Agua', 'cat-servicios', 28000, 20, 32000),
    gasto('Sistema contable', 'cat-software', 24000, 1, 32000),
    gasto('Actualizaciones', 'cat-software', 14000, 1),
    gasto('Útiles', 'cat-libreria', 14000, 25, 18000),
    gasto('Limpieza', 'cat-limpieza', 175000, 28, 205000),
    gasto('Ingresos Brutos', 'cat-iibb', 440000, 15, 460000),
    gasto('Matrícula Consejo Profesional', 'cat-consejo', 180000, 20, undefined, { frequency: 'anual', startMonth: addMonths(cm, 3), baseMonth: addMonths(cm, 3), increase: { mode: 'ninguno', pct: 0, everyMonths: 1 } }),
  ]
  d.rules = [...rIngresos, ...rGastos]

  const settle = (rule: RecurringRule, m: string, accountId: string) => {
    const date = dateInMonth(m, rule.dueDay)
    if (date > t) return
    const mov = {
      id: uid(),
      date,
      type: rule.kind,
      accountId,
      amount: rule.amount,
      categoryId: rule.categoryId,
      clientId: rule.clientId,
      description: rule.name,
      occurrenceId: `${rule.id}:${m}`,
    }
    d.movements.push(mov)
    d.settlements.push({ occurrenceId: mov.occurrenceId, status: 'hecho', movementId: mov.id, amount: rule.amount, date })
  }
  const debtors = new Set([cl(9).id, cl(12).id])
  for (const m of [ppm, pm]) {
    for (const r of rGastos) settle(r, m, galicia.id)
    for (const r of rIngresos) {
      if (r.clientId && debtors.has(r.clientId) && (m === pm || r.clientId === cl(12).id)) continue
      settle(r, m, r.accountId ?? galicia.id)
    }
  }
  // Este mes: ya se cobraron algunos y se pagaron los primeros gastos
  for (const r of rIngresos.slice(3, 8)) settle(r, cm, galicia.id)
  for (const r of rGastos.filter((g) => g.dueDay <= 5)) settle(r, cm, galicia.id)

  d.movements.push(
    { id: uid(), date: dateInMonth(pm, 22), type: 'ingreso', accountId: mp.id, amount: 380000, categoryId: 'cat-trabajos', clientId: cl(5).id, description: 'Certificación de ingresos' },
    { id: uid(), date: dateInMonth(pm, 14), type: 'gasto', accountId: efectivo.id, amount: 42000, categoryId: 'cat-libreria', description: 'Resmas y tóner' },
    { id: uid(), date: dateInMonth(cm, 2), type: 'gasto', accountId: mp.id, amount: 25000, categoryId: 'cat-movilidad', description: 'Taxis / Uber' },
  )

  // Me deben: cosas pagadas por cuenta de clientes
  const recv = (clientId: string, daysAgo: number, description: string, amount: number, extra: Partial<Receivable> = {}) => {
    const date = addDaysStr(t, -daysAgo)
    const movId = uid()
    const id = uid()
    d.movements.push({ id: movId, date, type: 'gasto', accountId: nacion.id, amount, categoryId: SYS.porCliente, clientId, description: `Pagado por cuenta de cliente: ${description}`, receivableId: id })
    d.receivables.push({ id, clientId, kind: 'reintegro', date, description, amount, currency: 'ARS', paidFromAccountId: nacion.id, movementId: movId, payments: [], ...extra })
    return d.receivables[d.receivables.length - 1]
  }
  recv(cl(4).id, 41, 'Tasa municipal de habilitación', 95000)
  recv(cl(7).id, 22, 'VEP Ganancias anticipo', 310000)
  recv(cl(7).id, 6, 'Sellado de contrato', 47000)
  recv(cl(11).id, 18, 'Recategorización monotributo - VEP', 32000)
  recv(cl(8).id, 3, 'Certificación de firma en escribanía', 22000)
  const lr = recv(cl(10).id, 35, 'Inscripción en IIBB + formularios', 60000)
  const pmov = uid()
  d.movements.push({ id: pmov, date: addDaysStr(t, -10), type: 'ingreso', accountId: mp.id, amount: 30000, categoryId: SYS.reintegros, clientId: cl(10).id, description: 'Pago parcial: Inscripción IIBB', receivableId: lr.id })
  lr.payments.push({ id: uid(), date: addDaysStr(t, -10), amount: 30000, accountId: mp.id, movementId: pmov })

  d.scenarios = [
    {
      id: uid(),
      name: 'Sumar una persona al equipo',
      active: false,
      items: [
        { ...newRule('gasto', d.settings), name: 'Sueldo nueva persona', categoryId: 'cat-sueldos', amount: 900000, startMonth: addMonths(cm, 2), baseMonth: addMonths(cm, 2) },
        { ...newRule('gasto', d.settings), name: 'Cargas sociales nueva persona', categoryId: 'cat-cargas', amount: 270000, startMonth: addMonths(cm, 2), baseMonth: addMonths(cm, 2) },
      ],
    },
    {
      id: uid(),
      name: 'Perder las comisiones de la aseguradora más grande',
      active: false,
      items: [
        { ...newRule('ingreso', d.settings), name: 'Sin comisiones Aseguradora del Sur', categoryId: SYS.comisiones, amount: -3400000, startMonth: nm, baseMonth: nm, increase: { mode: 'general', pct: 0, everyMonths: 1 } },
      ],
    },
  ]

  d.updatedAt = new Date().toISOString()
  return d
}
