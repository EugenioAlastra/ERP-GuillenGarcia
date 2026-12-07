import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { FileDown, FileSpreadsheet, Mail, ReceiptText, Sheet, ShieldCheck, Upload } from 'lucide-react'
import { useData } from '../store'
import { shortTipo } from '../lib/importer'
import { receivableBalance } from '../lib/engine'
import { fmtDate, money, monthName, monthOf, sum } from '../lib/utils'
import { Button, Card, EmptyState, LevelBadge, PageHeader, Select } from '../components/ui'
import { navigate } from '../router'
import { exportExcel, exportPDF } from '../lib/export'

const NEXT = [
  { icon: ReceiptText, title: 'Emitir facturas desde acá', text: 'Factura A, B, FCE MiPyME y notas de crédito con ARCA, sin entrar a la web.' },
  { icon: Mail, title: 'Enviar al cliente', text: 'La factura en PDF por WhatsApp o email con un botón.' },
  { icon: ShieldCheck, title: 'Certificado y punto de venta', text: 'Configuración del certificado digital del estudio.' },
]

const isCredit = (tipo: string) => /nota de cr|^nc/i.test(tipo)

export const Facturacion = () => {
  const data = useData()
  const invoices = useMemo(() => [...(data.invoices ?? [])].sort((a, b) => b.date.localeCompare(a.date) || b.numero - a.numero), [data.invoices])
  const months = [...new Set(invoices.map((i) => monthOf(i.date)))].sort().reverse()
  const [month, setMonth] = useState(months[0] ?? '')
  const list = invoices.filter((i) => !month || monthOf(i.date) === month)
  const sign = (t: string) => (isCredit(t) ? -1 : 1)
  const neto = sum(list.map((i) => sign(i.tipo) * i.neto))
  const iva = sum(list.map((i) => sign(i.tipo) * i.iva))
  const total = sum(list.map((i) => sign(i.tipo) * i.total))

  const statusOf = (receivableId?: string) => {
    const r = data.receivables.find((x) => x.id === receivableId)
    if (!r) return null
    return receivableBalance(r) <= 0.009 ? 'cobrada' : r.payments.length ? 'parcial' : 'pendiente'
  }

  const rows = () =>
    list.map((i) => ({ Fecha: fmtDate(i.date), Comprobante: `${shortTipo(i.tipo)} ${i.puntoVenta}-${i.numero}`, Cliente: i.name, CUIT: i.cuit, Neto: sign(i.tipo) * i.neto, IVA: sign(i.tipo) * i.iva, Total: sign(i.tipo) * i.total }))

  return (
    <div>
      <PageHeader
        title="Facturación"
        subtitle="Comprobantes emitidos, IVA del mes y estado de cobro"
        icon={FileSpreadsheet}
        actions={
          <>
            {invoices.length > 0 && (
              <>
                <Button variant="secondary" icon={Sheet} onClick={() => exportExcel(`Libro ventas ${month}`, [{ name: 'Ventas', rows: rows() }])}>
                  Excel
                </Button>
                <Button
                  variant="secondary"
                  icon={FileDown}
                  onClick={() =>
                    exportPDF(`Libro ventas ${month}`, 'Comprobantes emitidos', `${data.settings.studioName} · ${month ? monthName(month) : 'Todos'}`, [
                      { head: ['Fecha', 'Comprobante', 'Cliente', 'Neto', 'IVA', 'Total'], body: rows().map((r) => [r.Fecha, r.Comprobante, r.Cliente, money(r.Neto), money(r.IVA), money(r.Total)]), foot: ['', '', 'TOTAL', money(neto), money(iva), money(total)] },
                    ], { landscape: true })
                  }
                >
                  PDF
                </Button>
              </>
            )}
            <Button icon={Upload} onClick={() => navigate('importar')}>
              Importar de ARCA
            </Button>
          </>
        }
      />

      {invoices.length === 0 ? (
        <Card>
          <EmptyState
            icon={ReceiptText}
            title="Todavía no hay comprobantes"
            text='Descargá "Mis Comprobantes → Emitidos" de ARCA en Excel y subilo acá: se crean los clientes, cada factura queda pendiente de cobro y ves el IVA de cada mes.'
            action={
              <Button icon={Upload} onClick={() => navigate('importar')}>
                Importar comprobantes
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <Select value={month} onChange={(e) => setMonth(e.target.value)} className="w-auto">
              <option value="">Todos los meses</option>
              {months.map((m) => (
                <option key={m} value={m}>
                  {monthName(m)}
                </option>
              ))}
            </Select>
            <span className="text-sm text-slate-500">{list.length} comprobantes</span>
          </div>
          <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tile label="Neto facturado" value={money(neto)} cls="bg-emerald-50 text-emerald-700" />
            <Tile label="IVA débito (a pagar)" value={money(iva)} cls="bg-red-50 text-red-700" />
            <Tile label="Total facturado" value={money(total)} cls="bg-slate-900 text-white" />
            <Tile
              label="Falta cobrar"
              value={money(sum(list.map((i) => data.receivables.find((r) => r.id === i.receivableId)).filter(Boolean).map((r) => receivableBalance(r!))))}
              cls="bg-amber-50 text-amber-700"
            />
          </div>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Comprobante</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3 text-right">Neto</th>
                  <th className="px-4 py-3 text-right">IVA</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Cobro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 whitespace-nowrap tabular-nums">
                {list.map((i) => {
                  const st = statusOf(i.receivableId)
                  const s = sign(i.tipo)
                  return (
                    <tr key={i.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 text-slate-500">{fmtDate(i.date)}</td>
                      <td className="px-4 py-2.5 font-medium">
                        {shortTipo(i.tipo)} {String(i.puntoVenta).padStart(4, '0')}-{String(i.numero).padStart(8, '0')}
                      </td>
                      <td className="max-w-[260px] truncate px-4 py-2.5">
                        <button className="truncate hover:underline" onClick={() => i.clientId && navigate('clientes', i.clientId)}>
                          {i.name}
                        </button>
                      </td>
                      <td className={clsx('px-4 py-2.5 text-right', s < 0 && 'text-red-600')}>{money(s * i.neto)}</td>
                      <td className={clsx('px-4 py-2.5 text-right text-slate-500', s < 0 && 'text-red-600')}>{money(s * i.iva)}</td>
                      <td className={clsx('px-4 py-2.5 text-right font-bold', s < 0 && 'text-red-600')}>{money(s * i.total)}</td>
                      <td className="px-4 py-2.5">
                        {st === 'cobrada' && <LevelBadge level="hecho" label="Cobrada" />}
                        {st === 'parcial' && <LevelBadge level="aviso" label="Parcial" />}
                        {st === 'pendiente' && <LevelBadge level="pendiente" label="Pendiente" />}
                        {!st && <span className="text-xs text-slate-400">—</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </Card>
        </>
      )}

      <div className="mt-8">
        <p className="mb-3 flex items-center gap-2 font-bold text-slate-800">
          <span className="rounded-full bg-orange-500 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">Próximamente</span> Facturación electrónica integrada con ARCA
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {NEXT.map((f) => (
            <Card key={f.title} className="p-4 opacity-80">
              <f.icon className="mb-2 text-orange-500" size={24} />
              <p className="font-bold text-slate-900">{f.title}</p>
              <p className="mt-1 text-sm text-slate-500">{f.text}</p>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}

const Tile = ({ label, value, cls }: { label: string; value: string; cls: string }) => (
  <div className={clsx('rounded-2xl p-4', cls)}>
    <p className="text-sm font-semibold opacity-90">{label}</p>
    <p className="text-xl font-extrabold tabular-nums">{value}</p>
  </div>
)
