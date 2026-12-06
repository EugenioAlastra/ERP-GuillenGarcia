import { useMemo, useState } from 'react'
import { BarChart3, FileDown, HandCoins, PieChart as PieIcon, Sheet, TableProperties } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useData } from '../store'
import { actualByMonth, debtsByClient, toARS, usdRate } from '../lib/engine'
import { addMonths, compactMoney, currentMonth, fmtDate, money, monthName, monthOf, monthShort, sum } from '../lib/utils'
import { Button, Card, Field, Input, PageHeader } from '../components/ui'
import { exportExcel, exportPDF } from '../lib/export'

export const Reportes = () => {
  const data = useData()
  const [from, setFrom] = useState(addMonths(currentMonth(), -5))
  const [to, setTo] = useState(currentMonth())
  const rate = usdRate(data.settings, data.usdRates)
  const months = useMemo(() => actualByMonth(data, from, to), [data, from, to])
  const accCur = new Map(data.accounts.map((a) => [a.id, a.currency]))

  const inRange = data.movements.filter((m) => monthOf(m.date) >= from && monthOf(m.date) <= to)
  const byCat = (kind: 'ingreso' | 'gasto') => {
    const map = new Map<string, number>()
    for (const m of inRange.filter((x) => x.type === kind)) {
      const k = m.categoryId ?? 'sin'
      map.set(k, (map.get(k) ?? 0) + toARS(m.amount, accCur.get(m.accountId) ?? 'ARS', rate))
    }
    return [...map.entries()]
      .map(([id, value]) => {
        const c = data.categories.find((x) => x.id === id)
        return { id, name: c?.name ?? 'Sin categoría', color: c?.color ?? '#94a3b8', value: Math.round(value) }
      })
      .sort((a, b) => b.value - a.value)
  }
  const gastosCat = byCat('gasto')
  const ingresosCat = byCat('ingreso')
  const period = `${monthName(from)} a ${monthName(to)}`

  const resumenRows = () => months.map((m) => ({ Mes: monthName(m.month), Ingresos: Math.round(m.incomes), Gastos: Math.round(m.expenses), Resultado: Math.round(m.net) }))
  const deudaRows = () =>
    debtsByClient(data).flatMap((g) =>
      g.items.map((i) => ({
        Cliente: data.clients.find((c) => c.id === g.clientId)?.name ?? '',
        Fecha: fmtDate(i.date),
        Concepto: i.description,
        Tipo: i.kind,
        Días: i.days,
        Estado: i.level,
        Moneda: i.currency,
        Saldo: i.balance,
      })),
    )
  const catRows = () => [...ingresosCat.map((c) => ({ Tipo: 'Ingreso', Categoría: c.name, Total: c.value })), ...gastosCat.map((c) => ({ Tipo: 'Gasto', Categoría: c.name, Total: c.value }))]

  const reports = [
    {
      icon: TableProperties,
      title: 'Resumen mes a mes',
      text: 'Cuánto entró, cuánto salió y el resultado de cada mes.',
      excel: () => exportExcel(`Resumen ${from} a ${to}`, [{ name: 'Resumen', rows: resumenRows() }]),
      pdf: () =>
        exportPDF(`Resumen ${from} a ${to}`, 'Resumen mensual', `${data.settings.studioName} · ${period}`, [
          {
            head: ['Mes', 'Ingresos', 'Gastos', 'Resultado'],
            body: resumenRows().map((r) => [r.Mes, money(r.Ingresos), money(r.Gastos), money(r.Resultado)]),
            foot: ['TOTAL', money(sum(months.map((m) => m.incomes))), money(sum(months.map((m) => m.expenses))), money(sum(months.map((m) => m.net)))],
          },
        ]),
    },
    {
      icon: HandCoins,
      title: 'Deudas de clientes',
      text: 'Todo lo que te deben, cliente por cliente, con antigüedad.',
      excel: () => exportExcel('Deudas de clientes', [{ name: 'Me deben', rows: deudaRows() }]),
      pdf: () =>
        exportPDF('Deudas de clientes', 'Me deben', `${data.settings.studioName} · al ${fmtDate(new Date().toISOString().slice(0, 10))}`, [
          {
            head: ['Cliente', 'Fecha', 'Concepto', 'Días', 'Saldo'],
            body: deudaRows().map((r) => [r.Cliente, r.Fecha, r.Concepto, r.Días, money(r.Saldo, r.Moneda as 'ARS')]),
            foot: ['TOTAL', '', '', '', money(sum(debtsByClient(data).map((g) => g.totalARS)))],
          },
        ], { landscape: true }),
    },
    {
      icon: PieIcon,
      title: 'Por categoría',
      text: 'En qué se va la plata y de dónde viene.',
      excel: () => exportExcel(`Categorias ${from} a ${to}`, [{ name: 'Categorías', rows: catRows() }]),
      pdf: () =>
        exportPDF(`Categorias ${from} a ${to}`, 'Ingresos y gastos por categoría', `${data.settings.studioName} · ${period}`, [
          { title: 'Ingresos', head: ['Categoría', 'Total'], body: ingresosCat.map((c) => [c.name, money(c.value)]), foot: ['TOTAL', money(sum(ingresosCat.map((c) => c.value)))] },
          { title: 'Gastos', head: ['Categoría', 'Total'], body: gastosCat.map((c) => [c.name, money(c.value)]), foot: ['TOTAL', money(sum(gastosCat.map((c) => c.value)))] },
        ]),
    },
    {
      icon: Sheet,
      title: 'Planilla completa',
      text: 'Un Excel con todo: movimientos, cuentas, clientes, fijos y deudas.',
      excel: () =>
        exportExcel('Finanzas completo', [
          { name: 'Resumen', rows: resumenRows() },
          {
            name: 'Movimientos',
            rows: [...data.movements]
              .sort((a, b) => a.date.localeCompare(b.date))
              .map((m) => ({
                Fecha: fmtDate(m.date),
                Tipo: m.type,
                Detalle: m.description,
                Categoría: data.categories.find((c) => c.id === m.categoryId)?.name ?? '',
                Cliente: data.clients.find((c) => c.id === m.clientId)?.name ?? '',
                Cuenta: data.accounts.find((a) => a.id === m.accountId)?.name ?? '',
                Importe: m.type === 'gasto' ? -m.amount : m.amount,
              })),
          },
          { name: 'Me deben', rows: deudaRows() },
          { name: 'Categorías', rows: catRows() },
          { name: 'Clientes', rows: data.clients.map((c) => ({ Nombre: c.name, CUIT: c.cuit ?? '', Teléfono: c.phone ?? '', Email: c.email ?? '' })) },
          {
            name: 'Fijos',
            rows: data.rules.map((r) => ({ Tipo: r.kind, Nombre: r.name, Importe: r.amount, Moneda: r.currency, Frecuencia: r.frequency, Día: r.dueDay, Aumento: r.increase.mode === 'propio' ? `${r.increase.pct}% c/${r.increase.everyMonths}m` : r.increase.mode })),
          },
        ]),
    },
  ]

  return (
    <div>
      <PageHeader title="Reportes" subtitle="Lo que realmente pasó, para analizar y exportar" icon={BarChart3} />

      <Card className="mb-5 flex flex-wrap items-end gap-3 p-4">
        <Field label="Desde">
          <Input type="month" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="Hasta">
          <Input type="month" value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
        <div className="flex gap-2">
          {[3, 6, 12].map((n) => (
            <Button
              key={n}
              size="sm"
              variant="secondary"
              onClick={() => {
                setFrom(addMonths(currentMonth(), -(n - 1)))
                setTo(currentMonth())
              }}
            >
              Últimos {n} meses
            </Button>
          ))}
        </div>
      </Card>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {reports.map((r) => (
          <Card key={r.title} className="flex flex-col p-4">
            <r.icon className="mb-2 text-cyan-600" size={26} />
            <p className="font-bold">{r.title}</p>
            <p className="mb-3 flex-1 text-sm text-slate-500">{r.text}</p>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" icon={Sheet} onClick={r.excel} className="flex-1">
                Excel
              </Button>
              {r.pdf && (
                <Button size="sm" variant="secondary" icon={FileDown} onClick={r.pdf} className="flex-1">
                  PDF
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-4 lg:col-span-2">
          <h3 className="mb-3 font-bold">Real: ingresos vs. gastos</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months.map((m) => ({ mes: monthShort(m.month), Ingresos: Math.round(m.incomes), Gastos: Math.round(m.expenses) }))}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="mes" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickFormatter={compactMoney} tickLine={false} axisLine={false} fontSize={12} width={60} />
                <Tooltip formatter={(v) => money(Number(v))} />
                <Legend />
                <Bar dataKey="Ingresos" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Gastos" fill="#f43f5e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <CatPie title="¿En qué se fue la plata?" items={gastosCat} />
        <CatPie title="¿De dónde vino la plata?" items={ingresosCat} />
      </div>
    </div>
  )
}

const CatPie = ({ title, items }: { title: string; items: { id: string; name: string; color: string; value: number }[] }) => {
  const total = sum(items.map((i) => i.value))
  return (
    <Card className="p-4">
      <h3 className="mb-3 font-bold">{title}</h3>
      {items.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">Sin datos en el período</p>
      ) : (
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <div className="h-48 w-48 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={items} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2}>
                  {items.map((i) => (
                    <Cell key={i.id} fill={i.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => money(Number(v))} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="w-full space-y-1.5 text-sm">
            {items.slice(0, 8).map((i) => (
              <li key={i.id} className="flex items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: i.color }} />
                <span className="flex-1 truncate">{i.name}</span>
                <span className="tabular-nums text-slate-500">{Math.round((i.value / total) * 100)}%</span>
                <span className="w-24 text-right font-semibold tabular-nums">{money(i.value)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}
