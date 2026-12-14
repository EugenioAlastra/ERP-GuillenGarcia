// Modelo de datos del ERP financiero.
// Todo el estado vive en un único documento (AppData) que se guarda
// localmente y se sincroniza con la nube.

export type Currency = 'ARS' | 'USD'
export type MonthKey = string // 'YYYY-MM'
export type DateStr = string // 'YYYY-MM-DD'

export type AccountType = 'efectivo' | 'banco' | 'billetera' | 'inversion' | 'otro'

export interface Account {
  id: string
  name: string
  type: AccountType
  currency: Currency
  initialBalance: number
  color: string
  archived?: boolean
}

export interface Client {
  id: string
  name: string
  cuit?: string
  phone?: string
  email?: string
  notes?: string
  archived?: boolean
}

export type CategoryKind = 'ingreso' | 'gasto'

export interface Category {
  id: string
  name: string
  kind: CategoryKind
  icon: string
  color: string
  system?: boolean // usadas internamente (no se pueden borrar)
}

export type MovementType = 'ingreso' | 'gasto' | 'transferencia'

export interface Movement {
  id: string
  date: DateStr
  type: MovementType
  accountId: string
  amount: number
  toAccountId?: string // transferencias
  toAmount?: number // transferencias entre monedas distintas
  categoryId?: string
  clientId?: string
  description: string
  // Vínculos
  occurrenceId?: string // pago/cobro de un fijo programado
  receivableId?: string // pago por cuenta de cliente o cobro de deuda
}

export type Frequency =
  | 'unica'
  | 'mensual'
  | 'bimestral'
  | 'trimestral'
  | 'cuatrimestral'
  | 'semestral'
  | 'anual'

export type IncreaseMode = 'ninguno' | 'general' | 'propio'

export interface IncreaseRule {
  mode: IncreaseMode
  pct: number // % de cada aumento (modo propio)
  everyMonths: number // cada cuántos meses aumenta (modo propio)
}

export interface PriceStep {
  from: MonthKey
  amount: number
}

// Ingreso o gasto que se repite (abono de cliente, alquiler, sueldo…)
export interface RecurringRule {
  id: string
  kind: CategoryKind
  name: string
  amount: number // monto vigente desde baseMonth
  currency: Currency
  categoryId?: string
  clientId?: string // para abonos
  accountId?: string // cuenta sugerida
  frequency: Frequency
  dueDay: number // día de vencimiento / cobro
  startMonth: MonthKey
  endMonth?: MonthKey
  baseMonth: MonthKey // desde cuándo rige "amount"
  increase: IncreaseRule
  alertDaysBefore: number // avisar X días antes del vencimiento
  priceSteps?: PriceStep[] // cambios de precio ya conocidos (ej: desde enero pasa a $X)
  active: boolean
  notes?: string
}

// Registro de que una ocurrencia (regla + mes) ya se pagó/cobró o se salteó
export interface Settlement {
  occurrenceId: string // `${ruleId}:${month}`
  status: 'hecho' | 'omitido' | 'facturado'
  receivableId?: string // si se facturó, la deuda que generó
  movementId?: string
  amount?: number
  date: DateStr
}

export type ReceivableKind = 'reintegro' | 'honorario' | 'otro'

export interface ReceivablePayment {
  id: string
  date: DateStr
  amount: number
  accountId: string
  movementId: string
}

// "Me deben": algo que pagué por un cliente o un honorario impago
export interface Receivable {
  id: string
  clientId: string
  kind: ReceivableKind
  date: DateStr
  description: string
  amount: number
  currency: Currency
  paidFromAccountId?: string // si lo pagué yo desde una cuenta del estudio
  movementId?: string // egreso generado al pagarlo
  alertDays?: number // aviso (amarillo) a los X días; vacío = config general
  urgentDays?: number // urgente (rojo) a los Y días
  payments: ReceivablePayment[]
  notes?: string
  invoice?: Invoice // si viene de un comprobante de ARCA
  categoryId?: string // categoría con la que entra el cobro
}

export interface Invoice {
  tipo: string // '1 - Factura A'
  puntoVenta: number
  numero: number
  cuit: string
  neto: number
  iva: number
  total: number
}

export interface Scenario {
  id: string
  name: string
  active: boolean
  items: RecurringRule[]
}

export type UsdRateType = 'oficial' | 'blue' | 'bolsa' | 'contadoconliqui' | 'mayorista' | 'tarjeta' | 'manual'

export interface UsdRate {
  casa: string
  nombre: string
  compra: number
  venta: number
  fechaActualizacion: string
}

export interface Settings {
  studioName: string
  ownerName: string
  inflationMonthlyPct: number // inflación general estimada (mensual)
  usdRateType: UsdRateType
  manualUsdRate: number
  defaultAlertDays: number // "Me deben": aviso amarillo
  defaultUrgentDays: number // "Me deben": urgente rojo
  defaultExpenseAlertDays: number // gastos: avisar X días antes
  trackingStartMonth: MonthKey // desde cuándo se controlan los fijos
  whatsappTemplate: string
  notifyDevice: boolean // avisos en el celular/computadora
  onboardingStep?: number // guía de inicio: paso en el que quedó
  onboardingDone?: boolean // guía de inicio terminada
}

export interface AppData {
  version: number
  accounts: Account[]
  clients: Client[]
  categories: Category[]
  movements: Movement[]
  rules: RecurringRule[]
  settlements: Settlement[]
  receivables: Receivable[]
  scenarios: Scenario[]
  settings: Settings
  usdRates: UsdRate[]
  usdRatesFetchedAt?: string
  invoices?: StoredInvoice[] // comprobantes emitidos importados de ARCA
  isDemo?: boolean
  updatedAt: string
}

export interface StoredInvoice extends Invoice {
  id: string
  date: DateStr
  clientId?: string
  name: string
  receivableId?: string
}
