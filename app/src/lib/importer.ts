// Importador de planillas: lee el archivo en el navegador (no se sube a ningún lado)
// y reconoce dos formatos:
//  1) Listados de comprobantes emitidos de ARCA ("Mis Comprobantes").
//  2) Grillas de conceptos por mes (filas = gastos/ingresos, columnas = meses).
import type { AppData, CategoryKind, Currency, MonthKey, RecurringRule, StoredInvoice } from './types'
import { SYS, newRule } from './defaults'
import { occurrenceId, occursIn } from './engine'
import { currentMonth, dateInMonth, monthOf, normalize, round2, uid } from './utils'

type Cell = string | number | boolean | null | undefined
type Row = Cell[]

export interface ParsedInvoice {
  key: string
  date: string // YYYY-MM-DD
  tipo: string
  puntoVenta: number
  numero: number
  cuit: string
  name: string
  neto: number
  iva: number
  total: number
  currency: Currency
  isCredit: boolean
  sheet: string
}

export interface MatrixRow {
  key: string
  sheet: string
  label: string
  values: Record<MonthKey, number>
  kind: CategoryKind
  selected: boolean
  categoryId: string
}

export interface ParsedFile {
  invoices: ParsedInvoice[]
  matrix: MatrixRow[]
  sheets: string[]
}

// ---------- Utilidades de lectura ----------
const isExcelDate = (v: Cell) => typeof v === 'number' && Number.isInteger(v) && v > 36000 && v < 60000
const excelToISO = (n: number) => {
  const d = new Date(Math.round((n - 25569) * 86400000))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}
const parseDateCell = (v: Cell): string | null => {
  if (isExcelDate(v)) return excelToISO(v as number)
  if (typeof v === 'string') {
    const m = v.trim().match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/)
    if (m) return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
    const iso = v.trim().match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`
  }
  return null
}
const num = (v: Cell): number => {
  if (typeof v === 'number') return v
  if (typeof v === 'string' && v.trim()) {
    let t = v.replace(/[^\d.,-]/g, '')
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
    const n = Number(t)
    return Number.isFinite(n) ? n : 0
  }
  return 0
}
const str = (v: Cell) => (v == null ? '' : String(v).trim())

export const formatCuit = (raw: string) => {
  const d = raw.replace(/\D/g, '')
  return d.length === 11 ? `${d.slice(0, 2)}-${d.slice(2, 10)}-${d.slice(10)}` : raw
}

const KEEP_UPPER = new Set(['sa', 's.a.', 'srl', 's.r.l.', 'sas', 's.a.s.', 'sacif', 'saic', 'sh', 's.', 'a.', 'r.', 'l.', 'art', 'ute', 'cuit'])
export const niceName = (s: string) =>
  s
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((w) => (KEEP_UPPER.has(w.toLowerCase()) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join(' ')

const INSURER = /segur|asegurador|mutual|previsi|prevenci|art\b|sancor|federaci|la caja|allianz|zurich|mapfre/i
export const guessIncomeCategory = (name: string) => (INSURER.test(name) ? SYS.comisiones : SYS.honorarios)

const EXPENSE_MAP: [RegExp, string][] = [
  [/alquiler/, 'cat-alquiler'],
  [/carga/, 'cat-cargas'],
  [/sueldo|honorario|vero|martin|ana\b|brian|flor|natalia|matias|luciana/, 'cat-sueldos'],
  [/telefono|internet|celular/, 'cat-internet'],
  [/\bluz\b|\bgas\b|agua|servicio/, 'cat-servicios'],
  [/sistema|actualizacion|software|licencia/, 'cat-software'],
  [/util|libreria|papel/, 'cat-libreria'],
  [/limpieza/, 'cat-limpieza'],
  [/ingresos brutos|iibb/, 'cat-iibb'],
  [/impuesto|monotributo|autonomo|ganancia/, 'cat-impuestos'],
  [/consejo|matricula/, 'cat-consejo'],
  [/banco|bancario|comision bancaria/, 'cat-bancarios'],
]
const INCOME_MAP: [RegExp, string][] = [
  [/balance|bces/, 'cat-balances'],
  [/comision/, SYS.comisiones],
  [/honorario|abono/, SYS.honorarios],
]
export const guessCategory = (label: string, kind: CategoryKind, data: AppData) => {
  const n = normalize(label)
  const exact = data.categories.find((c) => c.kind === kind && normalize(c.name) === n)
  if (exact) return exact.id
  for (const [re, id] of kind === 'gasto' ? EXPENSE_MAP : INCOME_MAP) if (re.test(n) && data.categories.some((c) => c.id === id)) return id
  return kind === 'gasto' ? SYS.otrosGastos : SYS.otrosIngresos
}

// ---------- Lectura del archivo ----------
export const parseWorkbook = async (file: File, data: AppData): Promise<ParsedFile> => {
  const XLSX = await import('xlsx')
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' })
  const invoices: ParsedInvoice[] = []
  const matrixMap = new Map<string, MatrixRow>()

  for (const sheetName of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json<Row>(wb.Sheets[sheetName], { header: 1, raw: true, defval: null, blankrows: true })
    parseInvoices(rows, sheetName, invoices)
    parseMatrix(rows, sheetName, matrixMap, data)
  }
  // Sin duplicados de comprobantes (por si están en dos hojas)
  const seen = new Set<string>()
  const uniq = invoices.filter((i) => (seen.has(i.key) ? false : (seen.add(i.key), true)))
  return { invoices: uniq.sort((a, b) => a.date.localeCompare(b.date)), matrix: [...matrixMap.values()], sheets: wb.SheetNames }
}

// Busca por orden de prioridad: primero coincidencia exacta, después "contiene".
// Así "Total IVA" gana sobre "IVA 21%" y "Neto Gravado Total" sobre "Neto Grav. IVA 21%".
const findCol = (header: string[], ...needles: string[]) => {
  for (const n of needles) {
    const i = header.indexOf(n)
    if (i >= 0) return i
  }
  for (const n of needles) {
    const i = header.findIndex((h) => h.includes(n))
    if (i >= 0) return i
  }
  return -1
}

const parseInvoices = (rows: Row[], sheet: string, out: ParsedInvoice[]) => {
  for (let r = 0; r < rows.length; r++) {
    const header = (rows[r] ?? []).map((c) => normalize(str(c)))
    const cName = findCol(header, 'denominacion receptor', 'denominacion comprador', 'razon social receptor')
    const cTotal = findCol(header, 'imp. total', 'importe total', 'imp total')
    if (cName < 0 || cTotal < 0) continue
    const cDate = findCol(header, 'fecha de emision', 'fecha')
    const cTipo = findCol(header, 'tipo de comprobante', 'tipo')
    const cNoGrav = findCol(header, 'neto no gravado')
    const cExento = findCol(header, 'op. exentas', 'exento')
    const cPv = findCol(header, 'punto de venta')
    const cNum = findCol(header, 'numero desde', 'nro. desde', 'numero')
    const cDoc = findCol(header, 'nro. doc. receptor', 'nro doc receptor', 'numero de documento', 'nro. doc')
    const cNeto = findCol(header, 'neto gravado total', 'imp. neto gravado', 'neto gravado', 'neto')
    const cIva = findCol(header, 'total iva', 'imp. iva', 'iva')
    const cMon = findCol(header, 'moneda')
    for (let i = r + 1; i < rows.length; i++) {
      const row = rows[i] ?? []
      const name = str(row[cName])
      const tipo = str(row[cTipo])
      if (normalize(str(row[cName])) === 'denominacion receptor') break // otro encabezado
      const date = parseDateCell(row[cDate])
      if (!name || !tipo || !date) continue
      const credit = /nota de cr|^nc|\b(3|8|13|203|208|213)\s*-/i.test(tipo)
      const total = Math.abs(num(row[cTotal]))
      if (!total) continue
      const neto =
        Math.abs(num(row[cNeto])) + (cNoGrav >= 0 ? Math.abs(num(row[cNoGrav])) : 0) + (cExento >= 0 ? Math.abs(num(row[cExento])) : 0) || total
      const iva = Math.abs(num(row[cIva]))
      const pv = num(row[cPv])
      const numero = num(row[cNum])
      const cuit = str(row[cDoc]).replace(/\.0$/, '').replace(/\D/g, '')
      const mon = normalize(str(row[cMon]))
      out.push({
        key: `${normalize(tipo).slice(0, 12)}|${pv}|${numero}`,
        date,
        tipo: credit && !/nota/i.test(tipo) ? 'Nota de Crédito' : tipo,
        puntoVenta: pv,
        numero,
        cuit,
        name: niceName(name),
        neto: round2(neto),
        iva: round2(iva),
        total: round2(total),
        currency: mon.startsWith('dol') || mon === 'usd' ? 'USD' : 'ARS',
        isCredit: credit,
        sheet,
      })
    }
  }
}

const parseMatrix = (rows: Row[], sheet: string, map: Map<string, MatrixRow>, data: AppData) => {
  const defaultKind: CategoryKind = /gasto|egreso/i.test(sheet) ? 'gasto' : 'ingreso'
  let header: { col: number; month: MonthKey }[] | null = null
  let labelCol = 0
  let afterTotal = false
  let kind = defaultKind
  for (const row of rows) {
    const cells = row ?? []
    const dateCols = cells.map((c, i) => (isExcelDate(c) ? i : -1)).filter((i) => i >= 0)
    if (dateCols.length >= 2) {
      header = dateCols.map((col) => ({ col, month: monthOf(excelToISO(cells[col] as number)) }))
      labelCol = Math.max(0, dateCols[0] - 1)
      afterTotal = false
      continue
    }
    if (!header) continue
    const label = str(cells[labelCol])
    const values: Record<MonthKey, number> = {}
    for (const h of header) {
      const v = cells[h.col]
      if (typeof v === 'number' && Number.isFinite(v)) values[h.month] = v
    }
    const hasNumbers = Object.keys(values).length > 0
    const n = normalize(label)
    if (!label) {
      if (hasNumbers) afterTotal = true // fila de total
      continue
    }
    if (/^(egresos|ingresos|otros ingresos|gastos)$/.test(n)) {
      kind = n === 'egresos' || n === 'gastos' ? 'gasto' : 'ingreso'
      continue
    }
    const isTotal = /^total|^subtotal/.test(n)
    if (isTotal) afterTotal = true
    const key = `${kind}|${n}`
    const prev = map.get(key)
    const nonZero = Object.values(values).some((v) => v !== 0)
    if (prev) {
      Object.assign(prev.values, values)
      continue
    }
    map.set(key, {
      key,
      sheet,
      label: label.trim(),
      values,
      kind,
      selected: nonZero && !afterTotal && !isTotal && !/^honorarios$/.test(n),
      categoryId: guessCategory(label, kind, data),
    })
  }
}

// ---------- De la grilla a un fijo ----------
export const matrixToRule = (row: MatrixRow, data: AppData): RecurringRule | null => {
  const cm = currentMonth()
  const months = Object.keys(row.values).sort()
  if (!months.length) return null
  const past = months.filter((m) => m <= cm)
  const baseMonth = past.length ? past[past.length - 1] : months[0]
  const amount = row.values[baseMonth]
  const start = baseMonth > cm ? baseMonth : cm
  const steps: { from: MonthKey; amount: number }[] = []
  let last = amount
  for (const m of months.filter((x) => x > baseMonth)) {
    const v = row.values[m]
    if (v && v !== last) {
      steps.push({ from: m, amount: v })
      last = v
    }
  }
  if (!amount && !steps.length) return null
  return {
    ...newRule(row.kind, data.settings),
    name: row.label.charAt(0).toUpperCase() + row.label.slice(1),
    kind: row.kind,
    amount: amount || steps[0]?.amount || 0,
    categoryId: row.categoryId,
    startMonth: start,
    baseMonth: start,
    increase: { mode: steps.length ? 'ninguno' : row.kind === 'gasto' ? 'general' : 'ninguno', pct: 0, everyMonths: 1 },
    priceSteps: steps.filter((s) => s.from > start),
  }
}

// ---------- Abonos sugeridos a partir de lo facturado ----------
export interface AbonoSuggestion {
  key: string // cuit o nombre
  name: string
  amount: number
  months: number
  categoryId: string
  selected: boolean
  dueDay: number
}

export const clientKey = (i: { cuit: string; name: string }) => i.cuit || normalize(i.name)

export const suggestAbonos = (invoices: ParsedInvoice[], data: AppData, useNeto: boolean): AbonoSuggestion[] => {
  const byClient = new Map<string, ParsedInvoice[]>()
  for (const i of invoices) if (!i.isCredit) byClient.set(clientKey(i), [...(byClient.get(clientKey(i)) ?? []), i])
  const out: AbonoSuggestion[] = []
  for (const [key, list] of byClient) {
    const months = [...new Set(list.map((i) => monthOf(i.date)))].sort()
    if (months.length < 2) continue
    const existing = findClient(data, list[0])
    if (existing && data.rules.some((r) => r.kind === 'ingreso' && r.clientId === existing.id && r.active)) continue
    const lastMonth = months[months.length - 1]
    const amount = round2(list.filter((i) => monthOf(i.date) === lastMonth).reduce((a, i) => a + (useNeto ? i.neto : i.total), 0))
    const day = Math.round(list.reduce((a, i) => a + Number(i.date.slice(8)), 0) / list.length)
    out.push({ key, name: list[0].name, amount, months: months.length, categoryId: guessIncomeCategory(list[0].name), selected: true, dueDay: Math.min(28, day + 7) })
  }
  return out.sort((a, b) => b.amount - a.amount)
}

const findClient = (data: AppData, i: { cuit: string; name: string }) =>
  data.clients.find((c) => (i.cuit && c.cuit?.replace(/\D/g, '') === i.cuit) || normalize(c.name) === normalize(i.name))

// ---------- Aplicar la importación ----------
export interface ImportOptions {
  useNeto: boolean
  pastAsPaid: boolean // facturas de meses anteriores: ya cobradas
  paidAccountId: string
  abonos: AbonoSuggestion[]
  matrix: MatrixRow[]
}

export interface ImportResult {
  invoices: number
  skipped: number
  clients: number
  abonos: number
  fijos: number
  pending: number
}

export const applyImport = (d: AppData, parsed: ParsedFile, opt: ImportOptions): ImportResult => {
  const res: ImportResult = { invoices: 0, skipped: 0, clients: 0, abonos: 0, fijos: 0, pending: 0 }
  const cm = currentMonth()
  d.invoices ??= []
  const existingKeys = new Set(d.invoices.map((i) => `${normalize(i.tipo).slice(0, 12)}|${i.puntoVenta}|${i.numero}`))

  // 1) Clientes
  const clientFor = (i: { cuit: string; name: string }) => {
    let c = findClient(d, i)
    if (!c) {
      c = { id: uid(), name: i.name, cuit: i.cuit ? formatCuit(i.cuit) : undefined }
      d.clients.push(c)
      res.clients++
    }
    return c
  }

  // 2) Abonos sugeridos elegidos
  for (const s of opt.abonos.filter((a) => a.selected && a.amount)) {
    const inv = parsed.invoices.find((i) => clientKey(i) === s.key)!
    const c = clientFor(inv)
    d.rules.push({
      ...newRule('ingreso', d.settings),
      name: `${s.categoryId === SYS.comisiones ? 'Comisiones' : 'Abono'} ${c.name}`,
      clientId: c.id,
      amount: s.amount,
      categoryId: s.categoryId,
      dueDay: s.dueDay,
      startMonth: cm,
      baseMonth: cm,
      increase: { mode: 'general', pct: 0, everyMonths: 1 },
    })
    res.abonos++
  }

  // 3) Comprobantes
  for (const i of parsed.invoices) {
    if (existingKeys.has(i.key)) {
      res.skipped++
      continue
    }
    const c = clientFor(i)
    const amount = opt.useNeto ? i.neto : i.total
    const stored: StoredInvoice = { id: uid(), date: i.date, tipo: i.tipo, puntoVenta: i.puntoVenta, numero: i.numero, cuit: i.cuit, neto: i.neto, iva: i.iva, total: i.total, clientId: c.id, name: c.name }
    d.invoices.push(stored)
    res.invoices++
    const m = monthOf(i.date)
    const label = `${shortTipo(i.tipo)} ${String(i.puntoVenta).padStart(4, '0')}-${String(i.numero).padStart(8, '0')}`

    if (i.isCredit) {
      // La nota de crédito descuenta de lo que el cliente debe
      const open = d.receivables.filter((r) => r.clientId === c.id && r.amount - r.payments.reduce((a, p) => a + p.amount, 0) > 0).sort((a, b) => b.date.localeCompare(a.date))[0]
      if (open) {
        open.amount = round2(Math.max(open.payments.reduce((a, p) => a + p.amount, 0), open.amount - amount))
        open.notes = `${open.notes ? `${open.notes}\n` : ''}Descontada ${label}`
      }
      continue
    }

    const categoryId = d.rules.find((r) => r.clientId === c.id && r.kind === 'ingreso')?.categoryId ?? guessIncomeCategory(c.name)
    const recvId = uid()
    const paid = opt.pastAsPaid && m < cm && !!opt.paidAccountId
    const payments = []
    if (paid) {
      // Cobro histórico: se registra el ingreso sin alterar el saldo actual de la cuenta
      const movementId = uid()
      d.movements.push({ id: movementId, date: i.date, type: 'ingreso', accountId: opt.paidAccountId, amount, categoryId, clientId: c.id, description: `Cobro ${label}`, receivableId: recvId })
      const acc = d.accounts.find((a) => a.id === opt.paidAccountId)
      if (acc) acc.initialBalance = round2(acc.initialBalance - amount)
      payments.push({ id: uid(), date: i.date, amount, accountId: opt.paidAccountId, movementId })
    } else res.pending++
    d.receivables.push({
      id: recvId,
      clientId: c.id,
      kind: 'honorario',
      date: i.date,
      description: label,
      amount,
      currency: i.currency,
      payments,
      categoryId,
      invoice: { tipo: i.tipo, puntoVenta: i.puntoVenta, numero: i.numero, cuit: i.cuit, neto: i.neto, iva: i.iva, total: i.total },
    })
    stored.receivableId = recvId

    // Si el cliente tiene abono ese mes, queda "facturado" (no se cuenta dos veces)
    const rule = d.rules.find((r) => r.kind === 'ingreso' && r.clientId === c.id && r.active && occursIn(r, m))
    if (rule) {
      const occ = occurrenceId(rule.id, m)
      if (!d.settlements.some((s) => s.occurrenceId === occ))
        d.settlements.push({ occurrenceId: occ, status: 'facturado', receivableId: recvId, date: i.date, amount })
    }
  }

  // 4) Fijos de la grilla
  for (const row of opt.matrix.filter((r) => r.selected)) {
    const rule = matrixToRule(row, d)
    if (!rule) continue
    d.rules.push(rule)
    res.fijos++
  }
  if (d.settings.trackingStartMonth > cm) d.settings.trackingStartMonth = cm
  return res
}

export const shortTipo = (tipo: string) => {
  const t = tipo.replace(/^\d+\s*-\s*/, '')
  if (/cr[eé]dito electr[oó]nica/i.test(t)) return `FCE ${t.trim().slice(-1)}`
  if (/nota de cr/i.test(t)) return `NC ${/\b[ABC]$/.test(t.trim()) ? t.trim().slice(-1) : ''}`.trim()
  if (/nota de d/i.test(t)) return `ND ${t.trim().slice(-1)}`
  return t.replace('Factura', 'Fact.').trim()
}

export const dueDateFor = (m: MonthKey, day: number) => dateInMonth(m, day)
