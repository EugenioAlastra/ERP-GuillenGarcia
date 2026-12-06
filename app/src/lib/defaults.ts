import type { AppData, Category, RecurringRule, Settings } from './types'
import { addMonths, currentMonth, dateInMonth, today, uid } from './utils'

export const DATA_VERSION = 1

export const SYS = {
  honorarios: 'cat-honorarios',
  reintegros: 'cat-reintegros',
  otrosIngresos: 'cat-otros-ingresos',
  porCliente: 'cat-por-cliente',
  otrosGastos: 'cat-otros-gastos',
}

export const defaultCategories = (): Category[] => [
  { id: SYS.honorarios, name: 'Honorarios / Abonos', kind: 'ingreso', icon: 'briefcase', color: '#059669', system: true },
  { id: 'cat-trabajos', name: 'Trabajos puntuales', kind: 'ingreso', icon: 'file-text', color: '#0d9488' },
  { id: SYS.reintegros, name: 'Reintegros de clientes', kind: 'ingreso', icon: 'undo', color: '#0284c7', system: true },
  { id: SYS.otrosIngresos, name: 'Otros ingresos', kind: 'ingreso', icon: 'plus-circle', color: '#65a30d', system: true },
  { id: 'cat-alquiler', name: 'Alquiler', kind: 'gasto', icon: 'home', color: '#dc2626' },
  { id: 'cat-sueldos', name: 'Sueldos', kind: 'gasto', icon: 'users', color: '#ea580c' },
  { id: 'cat-cargas', name: 'Cargas sociales', kind: 'gasto', icon: 'landmark', color: '#d97706' },
  { id: 'cat-servicios', name: 'Servicios (luz, gas, agua)', kind: 'gasto', icon: 'zap', color: '#ca8a04' },
  { id: 'cat-internet', name: 'Internet y teléfono', kind: 'gasto', icon: 'wifi', color: '#7c3aed' },
  { id: 'cat-software', name: 'Software y sistemas', kind: 'gasto', icon: 'monitor', color: '#4f46e5' },
  { id: 'cat-impuestos', name: 'Impuestos propios', kind: 'gasto', icon: 'receipt', color: '#be123c' },
  { id: 'cat-consejo', name: 'Consejo profesional', kind: 'gasto', icon: 'award', color: '#9333ea' },
  { id: 'cat-libreria', name: 'Librería e insumos', kind: 'gasto', icon: 'pencil', color: '#0891b2' },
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
})

export const emptyData = (): AppData => ({
  version: DATA_VERSION,
  accounts: [
    { id: uid(), name: 'Efectivo', type: 'efectivo', currency: 'ARS', initialBalance: 0, color: '#16a34a' },
  ],
  clients: [],
  categories: defaultCategories(),
  movements: [],
  rules: [],
  settlements: [],
  receivables: [],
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
})

// ---------- Datos de ejemplo para la demo ----------
export const demoData = (): AppData => {
  const d = emptyData()
  const cm = currentMonth()
  const pm = addMonths(cm, -1)
  const ppm = addMonths(cm, -2)
  d.isDemo = true
  d.settings.studioName = 'Estudio Guillén García'
  d.settings.trackingStartMonth = ppm

  const efectivo = d.accounts[0]
  efectivo.initialBalance = 180000
  const galicia = { id: uid(), name: 'Banco Galicia', type: 'banco' as const, currency: 'ARS' as const, initialBalance: 3900000, color: '#ea580c' }
  const nacion = { id: uid(), name: 'Banco Nación', type: 'banco' as const, currency: 'ARS' as const, initialBalance: 890000, color: '#0369a1' }
  const mp = { id: uid(), name: 'Mercado Pago', type: 'billetera' as const, currency: 'ARS' as const, initialBalance: 420000, color: '#0ea5e9' }
  const usd = { id: uid(), name: 'Dólares (caja fuerte)', type: 'efectivo' as const, currency: 'USD' as const, initialBalance: 3500, color: '#15803d' }
  d.accounts.push(galicia, nacion, mp, usd)

  const names = [
    ['Panadería Don Luis SRL', '30-71234567-8', '5493815551234'],
    ['Juan Pérez (monotributo)', '20-28123456-3', '5493815552345'],
    ['Ferretería El Tornillo', '30-70987654-1', '5493815553456'],
    ['María Gómez', '27-31234567-0', '5493815554567'],
    ['Constructora Norte SA', '30-71555444-9', '5493815555678'],
    ['Lucía Fernández (autónoma)', '27-33444555-6', '5493815556789'],
    ['Estudio Jurídico Ríos & Asoc.', '30-71888999-2', '5493815557890'],
    ['Kiosco La Esquina', '20-25666777-4', '5493815558901'],
  ]
  d.clients = names.map(([name, cuit, phone]) => ({ id: uid(), name, cuit, phone }))
  const [panaderia, juan, ferreteria, maria, constructora, lucia, rios, kiosco] = d.clients

  const abono = (client: typeof panaderia, amount: number, inc?: Partial<RecurringRule['increase']>): RecurringRule => ({
    ...newRule('ingreso', d.settings),
    name: `Abono ${client.name}`,
    clientId: client.id,
    amount,
    dueDay: 10,
    startMonth: ppm,
    baseMonth: ppm,
    accountId: galicia.id,
    increase: { mode: 'ninguno', pct: 0, everyMonths: 3, ...inc },
  })
  const gasto = (name: string, categoryId: string, amount: number, dueDay: number, inc: RecurringRule['increase'], extra: Partial<RecurringRule> = {}): RecurringRule => ({
    ...newRule('gasto', d.settings),
    name,
    categoryId,
    amount,
    dueDay,
    startMonth: ppm,
    baseMonth: ppm,
    accountId: galicia.id,
    increase: inc,
    ...extra,
  })

  const rAbonos = [
    abono(panaderia, 380000, { mode: 'propio', pct: 10, everyMonths: 3 }),
    abono(juan, 120000),
    abono(ferreteria, 320000, { mode: 'propio', pct: 10, everyMonths: 3 }),
    abono(maria, 150000),
    abono(constructora, 950000, { mode: 'general' }),
    abono(lucia, 140000),
    abono(rios, 450000, { mode: 'propio', pct: 12, everyMonths: 4 }),
    abono(kiosco, 90000),
  ]
  const rGastos = [
    gasto('Alquiler de la oficina', 'cat-alquiler', 650000, 5, { mode: 'propio', pct: 15, everyMonths: 4 }),
    gasto('Sueldo secretaria', 'cat-sueldos', 850000, 5, { mode: 'general', pct: 0, everyMonths: 1 }),
    gasto('Cargas sociales (F.931)', 'cat-cargas', 260000, 11, { mode: 'general', pct: 0, everyMonths: 1 }),
    gasto('Luz', 'cat-servicios', 48000, 18, { mode: 'general', pct: 0, everyMonths: 1 }, { frequency: 'bimestral' }),
    gasto('Internet + teléfono', 'cat-internet', 42000, 15, { mode: 'propio', pct: 4, everyMonths: 1 }),
    gasto('Sistema contable', 'cat-software', 95000, 1, { mode: 'propio', pct: 20, everyMonths: 6 }),
    gasto('Matrícula Consejo Profesional', 'cat-consejo', 180000, 20, { mode: 'ninguno', pct: 0, everyMonths: 1 }, { frequency: 'anual', startMonth: addMonths(cm, 2), baseMonth: addMonths(cm, 2) }),
    gasto('Autónomos', 'cat-impuestos', 120000, 7, { mode: 'general', pct: 0, everyMonths: 1 }),
  ]
  d.rules = [...rAbonos, ...rGastos]

  // Historia: meses pasados cobrados/pagados (algunos no)
  const settle = (rule: RecurringRule, m: string, accountId: string) => {
    const date = dateInMonth(m, rule.dueDay)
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
  for (const m of [ppm, pm]) {
    for (const r of rGastos) if (r.startMonth <= m && (r.frequency !== 'bimestral' || m === ppm)) settle(r, m, galicia.id)
    for (const r of rAbonos) {
      if (r.clientId === juan.id && m === pm) continue // Juan no pagó el mes pasado
      if (r.clientId === maria.id) continue // María debe dos meses
      settle(r, m, r.clientId === lucia.id ? mp.id : galicia.id)
    }
  }
  // Este mes: algunos ya cobrados/pagados
  const t = today()
  for (const r of rAbonos.slice(0, 2)) if (dateInMonth(cm, 10) <= t) settle(r, cm, galicia.id)
  settle(rGastos[5], cm, galicia.id)

  // Movimientos sueltos
  d.movements.push(
    { id: uid(), date: dateInMonth(pm, 22), type: 'ingreso', accountId: mp.id, amount: 250000, categoryId: 'cat-trabajos', clientId: constructora.id, description: 'Certificación de ingresos' },
    { id: uid(), date: dateInMonth(pm, 14), type: 'gasto', accountId: efectivo.id, amount: 35000, categoryId: 'cat-libreria', description: 'Resmas y tóner' },
    { id: uid(), date: dateInMonth(cm, 2), type: 'gasto', accountId: mp.id, amount: 18000, categoryId: 'cat-movilidad', description: 'Taxis / Uber' },
  )

  // Me deben: cosas que pagó por los clientes
  const recv = (clientId: string, daysAgo: number, description: string, amount: number, extra: Partial<AppData['receivables'][number]> = {}) => {
    const date = addDaysStr(t, -daysAgo)
    const movId = uid()
    const id = uid()
    d.movements.push({ id: movId, date, type: 'gasto', accountId: nacion.id, amount, categoryId: SYS.porCliente, clientId, description: `Pagado por cuenta de cliente: ${description}`, receivableId: id })
    d.receivables.push({ id, clientId, kind: 'reintegro', date, description, amount, currency: 'ARS', paidFromAccountId: nacion.id, movementId: movId, payments: [], ...extra })
  }
  recv(panaderia.id, 41, 'Tasa municipal de habilitación', 85000)
  recv(constructora.id, 22, 'VEP Ganancias anticipo', 310000)
  recv(constructora.id, 6, 'Sellado de contrato', 47000)
  recv(juan.id, 18, 'Recategorización monotributo - VEP', 28000)
  recv(ferreteria.id, 3, 'Certificación de firma en escribanía', 22000)
  // Una deuda con pago parcial
  recv(lucia.id, 35, 'Inscripción en IIBB + formularios', 60000)
  const lr = d.receivables[d.receivables.length - 1]
  const pmov = uid()
  d.movements.push({ id: pmov, date: addDaysStr(t, -10), type: 'ingreso', accountId: mp.id, amount: 30000, categoryId: SYS.reintegros, clientId: lucia.id, description: 'Pago parcial: Inscripción IIBB', receivableId: lr.id })
  lr.payments.push({ id: uid(), date: addDaysStr(t, -10), amount: 30000, accountId: mp.id, movementId: pmov })

  // Escenarios
  d.scenarios = [
    {
      id: uid(),
      name: 'Contratar un/a asistente',
      active: false,
      items: [
        { ...newRule('gasto', d.settings), name: 'Sueldo asistente', categoryId: 'cat-sueldos', amount: 700000, startMonth: addMonths(cm, 2), baseMonth: addMonths(cm, 2) },
        { ...newRule('gasto', d.settings), name: 'Cargas sociales asistente', categoryId: 'cat-cargas', amount: 210000, startMonth: addMonths(cm, 2), baseMonth: addMonths(cm, 2) },
      ],
    },
    {
      id: uid(),
      name: 'Perder el cliente más grande',
      active: false,
      items: [
        { ...newRule('ingreso', d.settings), name: 'Sin abono Constructora Norte', amount: -950000, startMonth: addMonths(cm, 1), baseMonth: addMonths(cm, 1), increase: { mode: 'general', pct: 0, everyMonths: 1 } },
      ],
    },
  ]

  d.updatedAt = new Date().toISOString()
  return d
}

const addDaysStr = (d: string, n: number) => {
  const [y, m, day] = d.split('-').map(Number)
  const x = new Date(y, m - 1, day + n)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}
