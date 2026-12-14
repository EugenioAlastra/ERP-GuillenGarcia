import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { CheckCircle2, FileSpreadsheet, FileUp, Loader2, Lock, Upload } from 'lucide-react'
import { useData, useStore } from '../store'
import { applyImport, matrixToRule, parseWorkbook, shortTipo, suggestAbonos, type AbonoSuggestion, type MatrixRow, type ParsedFile } from '../lib/importer'
import { emptyData } from '../lib/defaults'
import { fmtDate, money, monthName, monthOf, sum } from '../lib/utils'
import { Button, Card, Field, PageHeader, Segmented, Select, Toggle, toast } from '../components/ui'
import { AccountSelect } from '../components/forms'
import { navigate } from '../router'
import { onboardingInProgress } from './Bienvenida'
import type { CategoryKind } from '../lib/types'

export const Importar = () => {
  const data = useData()
  const { update, replaceAll } = useStore()
  const [parsed, setParsed] = useState<ParsedFile | null>(null)
  const [fileName, setFileName] = useState('')
  const [loading, setLoading] = useState(false)
  const [useNeto, setUseNeto] = useState(false)
  const [pastAsPaid, setPastAsPaid] = useState(true)
  const [accountId, setAccountId] = useState(data.accounts.find((a) => a.type === 'banco')?.id ?? data.accounts[0]?.id ?? '')
  const [abonos, setAbonos] = useState<AbonoSuggestion[]>([])
  const [matrix, setMatrix] = useState<MatrixRow[]>([])
  const [drag, setDrag] = useState(false)

  const read = async (file: File) => {
    setLoading(true)
    try {
      const p = await parseWorkbook(file, data)
      if (!p.invoices.length && !p.matrix.length) {
        toast('No encontré comprobantes ni una grilla de meses en el archivo', 'error')
        return
      }
      setParsed(p)
      setFileName(file.name)
      setAbonos(suggestAbonos(p.invoices, data, useNeto))
      setMatrix(p.matrix)
    } catch {
      toast('No se pudo leer el archivo', 'error')
    } finally {
      setLoading(false)
    }
  }

  const invoices = parsed?.invoices ?? []
  const facturas = invoices.filter((i) => !i.isCredit)
  const ncs = invoices.filter((i) => i.isCredit)
  const byMonth = useMemo(() => {
    const m = new Map<string, { count: number; neto: number; iva: number; total: number }>()
    for (const i of invoices) {
      const k = monthOf(i.date)
      const g = m.get(k) ?? { count: 0, neto: 0, iva: 0, total: 0 }
      const s = i.isCredit ? -1 : 1
      g.count++
      g.neto += s * i.neto
      g.iva += s * i.iva
      g.total += s * i.total
      m.set(k, g)
    }
    return [...m.entries()].sort()
  }, [invoices])
  const clientsCount = new Set(invoices.map((i) => i.cuit || i.name)).size
  const tipos = [...new Set(invoices.map((i) => shortTipo(i.tipo)))]

  const doImport = () => {
    if (!parsed) return
    if (data.isDemo) {
      if (!confirm('Estás con los datos de ejemplo. Para importar tu planilla se borran los datos de ejemplo y se empieza con los tuyos. ¿Seguir?')) return
      replaceAll(emptyData())
    }
    let result: ReturnType<typeof applyImport> | undefined
    update((d) => {
      const acc = d.accounts.find((a) => a.id === accountId) ? accountId : d.accounts.find((a) => a.type === 'banco')?.id ?? d.accounts[0]?.id ?? ''
      result = applyImport(d, parsed, { useNeto, pastAsPaid, paidAccountId: acc, abonos, matrix })
    })
    const r = result!
    toast(`Listo: ${r.invoices} comprobantes, ${r.clients} clientes, ${r.abonos} abonos y ${r.fijos} fijos importados`)
    // Si vino desde la guía de inicio, vuelve a la guía
    navigate(onboardingInProgress(useStore.getState().data) ? 'bienvenida' : 'inicio')
  }

  return (
    <div>
      <PageHeader title="Importar planilla" subtitle="Pasá tu Excel al sistema en un minuto" icon={Upload} />

      {!parsed && (
        <>
          <label
            onDragOver={(e) => {
              e.preventDefault()
              setDrag(true)
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDrag(false)
              const f = e.dataTransfer.files[0]
              if (f) read(f)
            }}
            className={clsx(
              'flex cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed p-10 text-center transition',
              drag ? 'border-brand-500 bg-brand-50' : 'border-slate-300 bg-white hover:border-brand-400',
            )}
          >
            {loading ? <Loader2 className="animate-spin text-brand-700" size={40} /> : <FileUp className="text-brand-700" size={44} />}
            <p className="text-lg font-bold text-slate-800">Elegí o arrastrá tu archivo de Excel</p>
            <p className="max-w-md text-sm text-slate-500">Se aceptan .xls, .xlsx y .csv. También sirve el listado “Mis Comprobantes” que se descarga de ARCA.</p>
            <input type="file" accept=".xls,.xlsx,.csv" hidden onChange={(e) => e.target.files?.[0] && read(e.target.files[0])} />
          </label>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-500">
            <Lock size={13} /> El archivo se lee en tu dispositivo: no se envía a ningún lado.
          </p>
          <div className="mt-6 grid gap-3 md:grid-cols-2">
            <Card className="p-4">
              <p className="font-bold">🧾 Comprobantes emitidos (ARCA)</p>
              <p className="text-sm text-slate-500">Crea los clientes, registra cada factura y deja lo de este mes en “Me deben” hasta que lo cobres. Las notas de crédito descuentan lo adeudado.</p>
            </Card>
            <Card className="p-4">
              <p className="font-bold">📅 Grilla de gastos e ingresos por mes</p>
              <p className="text-sm text-slate-500">Cada fila (alquiler, sueldos, luz…) pasa a ser un fijo con su monto actual y los aumentos que ya cargaste para los meses que vienen.</p>
            </Card>
          </div>
        </>
      )}

      {parsed && (
        <div className="space-y-6">
          <Card className="flex flex-wrap items-center gap-3 p-4">
            <FileSpreadsheet className="text-emerald-600" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{fileName}</p>
              <p className="text-sm text-slate-500">
                {parsed.sheets.length} hojas · {facturas.length} facturas · {ncs.length} notas de crédito · {matrix.length} filas de grilla
              </p>
            </div>
            <Button variant="ghost" onClick={() => setParsed(null)}>
              Elegir otro archivo
            </Button>
          </Card>

          {invoices.length > 0 && (
            <section>
              <h2 className="mb-2 text-lg font-bold">1 · Comprobantes emitidos</h2>
              <Card className="p-4">
                <p className="mb-3 text-sm text-slate-600">
                  Encontré comprobantes de <b>{clientsCount} clientes</b> ({tipos.join(', ')}). Los clientes que no existan se crean solos.
                </p>
                <div className="mb-4 overflow-x-auto">
                  <table className="w-full min-w-[480px] text-sm">
                    <thead className="text-left text-xs uppercase text-slate-500">
                      <tr>
                        <th className="py-2">Mes</th>
                        <th className="py-2 text-right">Comprobantes</th>
                        <th className="py-2 text-right">Neto</th>
                        <th className="py-2 text-right">IVA</th>
                        <th className="py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {byMonth.map(([m, g]) => (
                        <tr key={m}>
                          <td className="py-2 font-semibold">{monthName(m)}</td>
                          <td className="py-2 text-right">{g.count}</td>
                          <td className="py-2 text-right">{money(g.neto)}</td>
                          <td className="py-2 text-right text-slate-500">{money(g.iva)}</td>
                          <td className="py-2 text-right font-bold">{money(g.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="¿Qué importe uso como ingreso?">
                    <Segmented
                      value={useNeto ? 'neto' : 'total'}
                      onChange={(v) => {
                        setUseNeto(v === 'neto')
                        setAbonos(suggestAbonos(invoices, data, v === 'neto'))
                      }}
                      options={[
                        { value: 'total', label: 'Total con IVA (lo que cobro)' },
                        { value: 'neto', label: 'Neto sin IVA' },
                      ]}
                    />
                  </Field>
                  <div>
                    <Toggle checked={pastAsPaid} onChange={setPastAsPaid} label="Las facturas de meses anteriores ya están cobradas" />
                    {pastAsPaid && (
                      <div className="mt-2">
                        <AccountSelect value={accountId} onChange={setAccountId} />
                        <p className="mt-1 text-xs text-slate-500">Se registran como cobradas para los reportes, sin cambiar el saldo actual de la cuenta.</p>
                      </div>
                    )}
                  </div>
                </div>
                <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  Las facturas de <b>este mes</b> quedan en “Me deben” hasta que marques que las cobraste.
                </p>
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm font-semibold text-brand-700">Ver los {invoices.length} comprobantes</summary>
                  <ul className="mt-2 max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 text-sm">
                    {invoices.map((i) => (
                      <li key={i.key} className="flex gap-3 px-3 py-1.5">
                        <span className="w-20 shrink-0 text-slate-500">{fmtDate(i.date)}</span>
                        <span className="w-24 shrink-0">{shortTipo(i.tipo)}</span>
                        <span className="min-w-0 flex-1 truncate">{i.name}</span>
                        <span className={clsx('font-semibold tabular-nums', i.isCredit && 'text-red-600')}>
                          {i.isCredit ? '-' : ''}
                          {money(useNeto ? i.neto : i.total)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              </Card>
            </section>
          )}

          {abonos.length > 0 && (
            <section>
              <h2 className="mb-1 text-lg font-bold">2 · Abonos que se repiten todos los meses</h2>
              <p className="mb-2 text-sm text-slate-500">Estos clientes se facturan todos los meses. Si los marcás, el sistema los va a esperar cada mes y los usa para proyectar.</p>
              <Card>
                <ul className="divide-y divide-slate-100">
                  {abonos.map((a, idx) => (
                    <li key={a.key} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                      <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={a.selected} onChange={(e) => setAbonos(abonos.map((x, j) => (j === idx ? { ...x, selected: e.target.checked } : x)))} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{a.name}</p>
                        <p className="text-xs text-slate-500">Facturado en {a.months} meses · se espera cobrar el día {a.dueDay}</p>
                      </div>
                      <div className="w-full sm:w-56">
                      <Select
                        value={a.categoryId}
                        className="py-1.5 text-sm"
                        onChange={(e) => setAbonos(abonos.map((x, j) => (j === idx ? { ...x, categoryId: e.target.value } : x)))}
                      >
                        {data.categories
                          .filter((c) => c.kind === 'ingreso')
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                      </Select>
                      </div>
                      <span className="w-32 text-right font-bold tabular-nums">{money(a.amount)}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </section>
          )}

          {matrix.length > 0 && (
            <section>
              <h2 className="mb-1 text-lg font-bold">3 · Gastos e ingresos fijos de la grilla</h2>
              <p className="mb-2 text-sm text-slate-500">Destildé los totales y los detalles que ya están sumados en otra fila. Revisalo y cambiá lo que quieras.</p>
              <Card>
                <ul className="divide-y divide-slate-100">
                  {matrix.map((row, idx) => {
                    const rule = matrixToRule(row, data)
                    const months = Object.keys(row.values).sort()
                    const set = (p: Partial<MatrixRow>) => setMatrix(matrix.map((x, j) => (j === idx ? { ...x, ...p } : x)))
                    return (
                      <li key={row.key} className={clsx('flex flex-wrap items-center gap-3 px-4 py-2.5', !row.selected && 'opacity-60')}>
                        <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={row.selected} onChange={(e) => set({ selected: e.target.checked })} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">{row.label}</p>
                          <p className="truncate text-xs text-slate-500">
                            {months.map((m) => `${monthName(m).slice(0, 3)}: ${row.values[m] ? money(row.values[m]) : '—'}`).join(' · ')}
                          </p>
                          {rule?.priceSteps?.length ? (
                            <p className="text-xs font-semibold text-amber-700">
                              {rule.priceSteps.map((s) => `Desde ${monthName(s.from)} pasa a ${money(s.amount)}`).join(' · ')}
                            </p>
                          ) : null}
                        </div>
                        <div className="w-28">
                        <Select value={row.kind} className="py-1.5 text-sm" onChange={(e) => set({ kind: e.target.value as CategoryKind, categoryId: e.target.value === 'gasto' ? 'cat-otros-gastos' : 'cat-otros-ingresos' })}>
                          <option value="gasto">Gasto</option>
                          <option value="ingreso">Ingreso</option>
                        </Select>
                        </div>
                        <div className="w-full sm:w-56">
                        <Select value={row.categoryId} className="py-1.5 text-sm" onChange={(e) => set({ categoryId: e.target.value })}>
                          {data.categories
                            .filter((c) => c.kind === row.kind)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                        </Select>
                        </div>
                        <span className="w-28 text-right font-bold tabular-nums">{rule ? money(rule.amount) : '—'}</span>
                      </li>
                    )
                  })}
                </ul>
              </Card>
            </section>
          )}

          <Card className="flex flex-wrap items-center gap-4 border-brand-300 bg-brand-50 p-5">
            <CheckCircle2 className="text-brand-700" size={28} />
            <div className="min-w-0 flex-1">
              <p className="font-bold text-slate-900">Todo listo para importar</p>
              <p className="text-sm text-slate-600">
                {facturas.length} facturas ({money(sum(facturas.map((i) => (useNeto ? i.neto : i.total))))}), {abonos.filter((a) => a.selected).length} abonos y {matrix.filter((m) => m.selected).length} fijos. Después
                podés editar todo.
              </p>
            </div>
            <Button size="lg" icon={Upload} onClick={doImport}>
              Importar
            </Button>
          </Card>
        </div>
      )}
    </div>
  )
}
