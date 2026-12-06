import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { AlertTriangle, FileDown, FlaskConical, Plus, Sheet, Trash2, TrendingUp } from 'lucide-react'
import { Area, Bar, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useData, useStore } from '../store'
import { groupProjection, liquidity, project, type ProjectionMonth } from '../lib/engine'
import { compactMoney, money, monthName, monthShort, sum, uid } from '../lib/utils'
import { Button, Card, CatIcon, Field, Input, PageHeader, Segmented, Toggle, toast } from '../components/ui'
import { openModal } from '../components/forms'
import { RulesList } from './Recurrentes'
import { exportExcel, exportPDF } from '../lib/export'

const GROUPS = [
  { value: 1, label: 'Mensual' },
  { value: 3, label: 'Trimestral' },
  { value: 6, label: 'Semestral' },
  { value: 12, label: 'Anual' },
]

const groupLabel = (g: { months: string[] }, size: number) =>
  size === 1 ? monthShort(g.months[0]) : `${monthShort(g.months[0])} – ${monthShort(g.months[g.months.length - 1])}`

export const Proyeccion = () => {
  const data = useData()
  const update = useStore((s) => s.update)
  const [months, setMonths] = useState(12)
  const [group, setGroup] = useState(1)
  const [view, setView] = useState<'grafico' | 'tabla' | 'categorias' | 'detalle'>('grafico')
  const [includeDebts, setIncludeDebts] = useState(false)
  const [includeScenarios, setIncludeScenarios] = useState(true)
  const [infl, setInfl] = useState(data.settings.inflationMonthlyPct)

  const proj = useMemo(
    () => project(data, { months, includeDebts, includeScenarios, inflationOverride: infl }),
    [data, months, includeDebts, includeScenarios, infl],
  )
  const base = useMemo(() => project(data, { months, includeDebts, includeScenarios: false, inflationOverride: infl }), [data, months, includeDebts, infl])
  const grouped = groupProjection(proj, group)
  const start = liquidity(data).totalARS
  const end = proj.at(-1)?.closing ?? start
  const worst = proj.reduce((a, b) => (b.closing < a.closing ? b : a), proj[0])
  const firstNegative = proj.find((p) => p.closing < 0)
  const activeScenarios = data.scenarios.filter((s) => s.active)

  const chartData = grouped.map((g, i) => ({
    mes: groupLabel(g, group),
    Ingresos: Math.round(g.incomes),
    Gastos: Math.round(g.expenses),
    'Me queda': Math.round(g.closing),
    ...(includeScenarios && activeScenarios.length ? { 'Sin escenarios': Math.round(groupProjection(base, group)[i]?.closing ?? 0) } : {}),
  }))

  const exportRows = () =>
    grouped.map((g) => ({
      Período: groupLabel(g, group),
      'Saldo inicial': Math.round(g.opening),
      Ingresos: Math.round(g.incomes),
      Gastos: Math.round(g.expenses),
      Resultado: Math.round(g.net),
      'Saldo final': Math.round(g.closing),
    }))

  return (
    <div>
      <PageHeader
        title="Proyección"
        subtitle="Cuánto vas a tener en los próximos meses según tus ingresos, gastos y aumentos"
        icon={TrendingUp}
        actions={
          <>
            <Button
              variant="secondary"
              icon={Sheet}
              onClick={() =>
                exportExcel('Proyeccion', [
                  { name: 'Proyección', rows: exportRows() },
                  {
                    name: 'Detalle',
                    rows: proj.flatMap((p) => p.lines.map((l) => ({ Mes: monthName(p.month), Concepto: l.label, Tipo: l.kind, Origen: l.source, Importe: Math.round(l.kind === 'gasto' ? -l.amount : l.amount) }))),
                  },
                ])
              }
            >
              Excel
            </Button>
            <Button
              variant="secondary"
              icon={FileDown}
              onClick={() =>
                exportPDF('Proyeccion', 'Proyección financiera', `${data.settings.studioName} · ${months} meses · inflación ${infl}% mensual`, [
                  { head: Object.keys(exportRows()[0] ?? {}), body: exportRows().map((r) => Object.values(r).map((v) => (typeof v === 'number' ? money(v) : v))) },
                ])
              }
            >
              PDF
            </Button>
          </>
        }
      />

      {/* ---------- Controles ---------- */}
      <Card className="mb-5 p-4">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <div>
            <p className="mb-1.5 text-sm font-semibold text-slate-700">¿Cuánto tiempo?</p>
            <Segmented value={months} onChange={setMonths} options={[3, 6, 12, 24, 36].map((n) => ({ value: n, label: n < 12 ? `${n} meses` : n === 12 ? '1 año' : `${n / 12} años` }))} />
          </div>
          <div>
            <p className="mb-1.5 text-sm font-semibold text-slate-700">Agrupar por</p>
            <Segmented value={group} onChange={setGroup} options={GROUPS.filter((g) => g.value <= months)} />
          </div>
          <div className="min-w-[220px] flex-1">
            <p className="mb-1.5 text-sm font-semibold text-slate-700">
              Inflación estimada: <span className="text-indigo-700">{infl}% por mes</span> <span className="font-normal text-slate-400">(≈ {Math.round((Math.pow(1 + infl / 100, 12) - 1) * 100)}% anual)</span>
            </p>
            <input type="range" min={0} max={10} step={0.1} value={infl} onChange={(e) => setInfl(Number(e.target.value))} className="w-full accent-indigo-600" />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-100 pt-4">
          <Toggle checked={includeDebts} onChange={setIncludeDebts} label="Suponer que cobro lo que me deben" />
          <Toggle checked={includeScenarios} onChange={setIncludeScenarios} label={`Incluir escenarios activos (${activeScenarios.length})`} />
        </div>
      </Card>

      {/* ---------- Resumen ---------- */}
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Tengo hoy" value={money(start)} />
        <Stat label={`Tendría en ${monthName(proj.at(-1)!.month)}`} value={money(end)} tone={end < start ? 'down' : 'up'} />
        <Stat label="Mes más ajustado" value={money(worst.closing)} sub={monthName(worst.month)} tone={worst.closing < 0 ? 'down' : undefined} />
        <Stat label="Resultado promedio por mes" value={money(sum(proj.map((p) => p.net)) / proj.length)} tone={sum(proj.map((p) => p.net)) < 0 ? 'down' : 'up'} />
      </div>
      {firstNegative && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800">
          <AlertTriangle className="mt-0.5 shrink-0" />
          <p>
            <b>Atención:</b> con estos números, en <b>{monthName(firstNegative.month)}</b> la plata no alcanzaría (quedaría {money(firstNegative.closing)}). Revisá gastos, aumentos de abonos o cobrá lo que te deben.
          </p>
        </div>
      )}

      <Segmented
        className="mb-4"
        value={view}
        onChange={setView}
        options={[
          { value: 'grafico', label: '📊 Gráfico' },
          { value: 'tabla', label: '📋 Tabla' },
          { value: 'categorias', label: '🏷️ Por categoría' },
          { value: 'detalle', label: '🔎 Detalle' },
        ]}
      />

      {view === 'grafico' && (
        <Card className="p-4">
          <div className="h-80 md:h-96">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData}>
                <defs>
                  <linearGradient id="saldo" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="mes" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickFormatter={compactMoney} tickLine={false} axisLine={false} fontSize={12} width={60} />
                <Tooltip formatter={(v) => money(Number(v))} />
                <Legend />
                <ReferenceLine y={0} stroke="#ef4444" strokeDasharray="4 4" />
                <Bar dataKey="Ingresos" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Gastos" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                <Area dataKey="Me queda" stroke="#4f46e5" strokeWidth={3} fill="url(#saldo)" />
                {includeScenarios && activeScenarios.length > 0 && <Line dataKey="Sin escenarios" stroke="#94a3b8" strokeDasharray="6 4" strokeWidth={2} dot={false} />}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {view === 'tabla' && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Período</th>
                <th className="px-4 py-3 text-right">Empiezo con</th>
                <th className="px-4 py-3 text-right">Entra</th>
                <th className="px-4 py-3 text-right">Sale</th>
                <th className="px-4 py-3 text-right">Resultado</th>
                <th className="px-4 py-3 text-right">Me queda</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {grouped.map((g) => (
                <tr key={g.label} className={clsx(g.closing < 0 && 'bg-red-50')}>
                  <td className="px-4 py-3 font-semibold">{group === 1 ? monthName(g.month) : groupLabel(g, group)}</td>
                  <td className="px-4 py-3 text-right text-slate-500">{money(g.opening)}</td>
                  <td className="px-4 py-3 text-right text-emerald-700">+{money(g.incomes)}</td>
                  <td className="px-4 py-3 text-right text-red-600">-{money(g.expenses)}</td>
                  <td className={clsx('px-4 py-3 text-right font-semibold', g.net < 0 ? 'text-red-600' : 'text-emerald-700')}>{money(g.net)}</td>
                  <td className={clsx('px-4 py-3 text-right font-bold', g.closing < 0 ? 'text-red-700' : 'text-slate-900')}>{money(g.closing)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {view === 'categorias' && <ByCategory proj={proj} />}

      {view === 'detalle' && (
        <div className="space-y-3">
          {proj.map((p) => (
            <Card key={p.month} className="p-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="font-bold">{monthName(p.month)}</p>
                <p className={clsx('font-bold tabular-nums', p.closing < 0 ? 'text-red-600' : 'text-slate-900')}>Me queda {money(p.closing)}</p>
              </div>
              <ul className="grid gap-x-6 text-sm md:grid-cols-2">
                {p.lines.map((l, i) => (
                  <li key={i} className="flex justify-between gap-2 border-b border-dashed border-slate-100 py-1">
                    <span className="truncate text-slate-600">
                      {l.source === 'escenario' && '🧪 '}
                      {l.source === 'atrasado' && '⚠️ '}
                      {l.source === 'deuda' && '🤝 '}
                      {l.label}
                    </span>
                    <span className={clsx('shrink-0 tabular-nums font-medium', l.kind === 'ingreso' ? 'text-emerald-700' : 'text-red-600')}>
                      {l.kind === 'ingreso' ? '+' : '-'}
                      {money(l.amount)}
                    </span>
                  </li>
                ))}
                {p.lines.length === 0 && <li className="text-slate-400">Sin movimientos previstos</li>}
              </ul>
            </Card>
          ))}
        </div>
      )}

      {/* ---------- Escenarios ---------- */}
      <div className="mt-10">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900">
              <FlaskConical className="text-violet-600" /> Escenarios: “¿Y si…?”
            </h2>
            <p className="text-sm text-slate-500">Probá qué pasaría sin tocar tus datos reales. Activalos para verlos en la proyección.</p>
          </div>
          <Button
            icon={Plus}
            variant="secondary"
            onClick={() => {
              const name = prompt('Nombre del escenario (ej: "Contratar un empleado")')
              if (!name) return
              update((d) => {
                d.scenarios.push({ id: uid(), name, active: true, items: [] })
              })
              toast('Escenario creado: agregale ingresos o gastos')
            }}
          >
            Nuevo escenario
          </Button>
        </div>
        <div className="space-y-4">
          {data.scenarios.length === 0 && <p className="text-sm text-slate-500">No hay escenarios.</p>}
          {data.scenarios.map((s) => (
            <Card key={s.id} className={clsx('p-4', s.active && 'ring-2 ring-violet-400')}>
              <div className="mb-3 flex flex-wrap items-center gap-3">
                <Toggle
                  checked={s.active}
                  onChange={(v) =>
                    update((d) => {
                      d.scenarios.find((x) => x.id === s.id)!.active = v
                    })
                  }
                />
                <Field label="" className="min-w-[200px] flex-1">
                  <Input
                    value={s.name}
                    onChange={(e) =>
                      update((d) => {
                        d.scenarios.find((x) => x.id === s.id)!.name = e.target.value
                      })
                    }
                    className="font-bold"
                  />
                </Field>
                <Button size="sm" variant="success" icon={Plus} onClick={() => openModal({ type: 'rule', kind: 'ingreso', scenarioId: s.id })}>
                  Ingreso
                </Button>
                <Button size="sm" variant="danger" icon={Plus} onClick={() => openModal({ type: 'rule', kind: 'gasto', scenarioId: s.id })}>
                  Gasto
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  icon={Trash2}
                  onClick={() =>
                    confirm('¿Borrar el escenario?') &&
                    update((d) => {
                      d.scenarios = d.scenarios.filter((x) => x.id !== s.id)
                    })
                  }
                />
              </div>
              {s.items.length ? <RulesList rules={s.items} scenarioId={s.id} /> : <p className="text-sm text-slate-500">Agregale ingresos o gastos hipotéticos.</p>}
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}

const Stat = ({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'up' | 'down' }) => (
  <Card className="p-4">
    <p className="text-sm text-slate-500">{label}</p>
    <p className={clsx('text-xl font-extrabold tabular-nums', tone === 'down' ? 'text-red-600' : tone === 'up' ? 'text-emerald-700' : 'text-slate-900')}>{value}</p>
    {sub && <p className="text-xs text-slate-500">{sub}</p>}
  </Card>
)

const ByCategory = ({ proj }: { proj: ProjectionMonth[] }) => {
  const data = useData()
  const rows = useMemo(() => {
    const map = new Map<string, { id: string; kind: string; total: number; perMonth: number[] }>()
    proj.forEach((p, i) => {
      for (const l of p.lines) {
        const id = l.source === 'deuda' ? 'deudas' : l.categoryId ?? `sin-${l.kind}`
        const r = map.get(id) ?? { id, kind: l.kind, total: 0, perMonth: proj.map(() => 0) }
        r.total += l.amount
        r.perMonth[i] += l.amount
        map.set(id, r)
      }
    })
    return [...map.values()].sort((a, b) => (a.kind === b.kind ? b.total - a.total : a.kind === 'ingreso' ? -1 : 1))
  }, [proj])
  const max = Math.max(...rows.map((r) => r.total), 1)
  return (
    <Card className="p-4">
      <ul className="space-y-3">
        {rows.map((r) => {
          const cat = data.categories.find((c) => c.id === r.id)
          const name = cat?.name ?? (r.id === 'deudas' ? 'Cobro de deudas' : 'Sin categoría')
          return (
            <li key={r.id} className="flex items-center gap-3">
              <CatIcon icon={cat?.icon ?? (r.id === 'deudas' ? 'hand-coins' : 'more')} color={cat?.color} />
              <div className="min-w-0 flex-1">
                <div className="flex justify-between gap-2 text-sm">
                  <span className="truncate font-semibold">{name}</span>
                  <span className={clsx('font-bold tabular-nums', r.kind === 'ingreso' ? 'text-emerald-700' : 'text-red-600')}>
                    {r.kind === 'ingreso' ? '+' : '-'}
                    {money(r.total)}
                  </span>
                </div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div className={clsx('h-full rounded-full', r.kind === 'ingreso' ? 'bg-emerald-500' : 'bg-rose-500')} style={{ width: `${(r.total / max) * 100}%` }} />
                </div>
                <p className="mt-0.5 text-xs text-slate-500">Promedio {money(r.total / proj.length)} por mes</p>
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
