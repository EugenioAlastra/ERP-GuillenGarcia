import type { Currency, DateStr, MonthKey } from './types'

export const uid = () =>
  (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`)

// ---------- Fechas ----------
const pad = (n: number) => String(n).padStart(2, '0')

export const toDateStr = (d: Date): DateStr => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = (): DateStr => toDateStr(new Date())
export const monthOf = (d: DateStr): MonthKey => d.slice(0, 7)
export const currentMonth = (): MonthKey => monthOf(today())

export const parseMonth = (m: MonthKey) => {
  const [y, mo] = m.split('-').map(Number)
  return { y, mo }
}

export const addMonths = (m: MonthKey, n: number): MonthKey => {
  const { y, mo } = parseMonth(m)
  const total = y * 12 + (mo - 1) + n
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`
}

export const diffMonths = (from: MonthKey, to: MonthKey) => {
  const a = parseMonth(from)
  const b = parseMonth(to)
  return (b.y - a.y) * 12 + (b.mo - a.mo)
}

export const daysInMonth = (m: MonthKey) => {
  const { y, mo } = parseMonth(m)
  return new Date(y, mo, 0).getDate()
}

export const dateInMonth = (m: MonthKey, day: number): DateStr =>
  `${m}-${pad(Math.min(Math.max(1, day), daysInMonth(m)))}`

export const parseDate = (d: DateStr) => {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(y, m - 1, day)
}

export const daysBetween = (from: DateStr, to: DateStr) =>
  Math.round((parseDate(to).getTime() - parseDate(from).getTime()) / 86400000)

export const addDays = (d: DateStr, n: number): DateStr => {
  const x = parseDate(d)
  x.setDate(x.getDate() + n)
  return toDateStr(x)
}

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

export const monthName = (m: MonthKey) => {
  const { y, mo } = parseMonth(m)
  return `${cap(MONTHS[mo - 1])} ${y}`
}
export const monthShort = (m: MonthKey) => {
  const { y, mo } = parseMonth(m)
  return `${cap(MONTHS_SHORT[mo - 1])} ${String(y).slice(2)}`
}
export const fmtDate = (d?: DateStr) => {
  if (!d) return ''
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}
export const fmtDateLong = (d: DateStr) => {
  const x = parseDate(d)
  return `${x.getDate()} de ${MONTHS[x.getMonth()]}`
}

export const relativeDays = (d: DateStr) => {
  const n = daysBetween(today(), d)
  if (n === 0) return 'hoy'
  if (n === 1) return 'mañana'
  if (n === -1) return 'ayer'
  if (n > 0) return `en ${n} días`
  return `hace ${-n} días`
}

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

// ---------- Dinero ----------
const fmtARS = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
const fmtARS2 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const money = (n: number, currency: Currency = 'ARS', decimals = false) => {
  const f = decimals ? fmtARS2 : fmtARS
  const sign = n < 0 ? '-' : ''
  const abs = Math.abs(n)
  return `${sign}${currency === 'USD' ? 'US$ ' : '$ '}${f.format(currency === 'USD' && !decimals ? Math.round(abs) : abs)}`
}

export const compactMoney = (n: number) => {
  const abs = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toLocaleString('es-AR', { maximumFractionDigits: 1 })}M`
  if (abs >= 1_000) return `${sign}$${Math.round(abs / 1_000).toLocaleString('es-AR')}k`
  return `${sign}$${Math.round(abs)}`
}

export const round2 = (n: number) => Math.round(n * 100) / 100

// Acepta "1.234,56", "1234.56", "1234,5"
export const parseAmount = (s: string): number => {
  if (!s) return 0
  let t = s.replace(/[^\d.,-]/g, '')
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
  else if ((t.match(/\./g) || []).length > 1) t = t.replace(/\./g, '')
  else if (/\.\d{3}$/.test(t)) t = t.replace('.', '')
  const n = Number(t)
  return Number.isFinite(n) ? n : 0
}

export const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0)

export const normalize = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
