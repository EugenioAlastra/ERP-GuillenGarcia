import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, DollarSign, HandCoins, PiggyBank, RefreshCw, Receipt, Wallet } from 'lucide-react'
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useData, useStore } from '../store'
import { alerts, debts, liquidity, pendingExpenses, pendingIncomes, project, toARS } from '../lib/engine'
import { compactMoney, currentMonth, fmtDate, money, monthName, monthShort, relativeDays, sum, today } from '../lib/utils'
import { Card, LEVEL_STYLE, LevelBadge, Money, toast } from '../components/ui'
import { navigate } from '../router'
import { openModal } from '../components/forms'
import { RATE_LABEL, fetchUsdRates } from '../lib/dolar'

export const Inicio = () => {
  const data = useData()
  const liq = liquidity(data)
  const rate = liq.rate
  const cm = currentMonth()

  const owed = debts(data)
  const owedTotal = sum(owed.map((d) => toARS(d.balance, d.currency, rate)))
  const owedUrgent = owed.filter((d) => d.level === 'urgente').length

  const expThisMonth = pendingExpenses(data, 0).filter((o) => o.month <= cm)
  const expTotal = sum(expThisMonth.map((o) => toARS(o.amount, o.rule.currency, rate)))
  const incThisMonth = pendingIncomes(data, 0).filter((o) => o.month === cm)
  const incTotal = sum(incThisMonth.map((o) => toARS(o.amount, o.rule.currency, rate)))

  const proj = useMemo(() => project(data, { months: 6, includeDebts: false, includeScenarios: false }), [data])
  const endOfMonth = proj[0]?.closing ?? liq.totalARS
  const al = alerts(data)
  const upcoming = pendingExpenses(data, 1)
    .filter((o) => o.daysToDue >= 0 && o.daysToDue <= 15)
    .slice(0, 6)

  const hour = new Date().getHours()
  const greet = hour < 13 ? 'Buen día' : hour < 20 ? 'Buenas tardes' : 'Buenas noches'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
          {greet}
          {data.settings.ownerName ? `, ${data.settings.ownerName}` : ''} 👋
        </h1>
        <p className="text-slate-500">Así están las finanzas del estudio hoy, {fmtDate(today())}.</p>
      </div>

      <PrimerosPasos />

      {/* ---------- Los 4 números clave ---------- */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Kpi
          icon={Wallet}
          tone="brand"
          label="Tengo hoy"
          value={liq.totalARS}
          sub={liq.usd ? `${money(liq.ars)} + ${money(liq.usd, 'USD')}` : 'en todas las cuentas'}
          onClick={() => navigate('cuentas')}
        />
        <Kpi
          icon={HandCoins}
          tone="amber"
          label="Me deben"
          value={owedTotal}
          sub={owedUrgent ? `⚠️ ${owedUrgent} urgente${owedUrgent > 1 ? 's' : ''}` : `${owed.length} pendientes`}
          onClick={() => navigate('medeben')}
        />
        <Kpi
          icon={Receipt}
          tone="red"
          label="Me falta pagar este mes"
          value={expTotal}
          sub={`${expThisMonth.length} gastos fijos`}
          onClick={() => navigate('gastos')}
        />
        <Kpi
          icon={PiggyBank}
          tone={endOfMonth < 0 ? 'negative' : 'green'}
          label="Me quedaría a fin de mes"
          value={endOfMonth}
          sub={incTotal ? `cobrando ${compactMoney(incTotal)} de abonos` : 'según lo previsto'}
          onClick={() => navigate('proyeccion')}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* ---------- Alertas ---------- */}
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="flex items-center gap-2 font-bold text-slate-900">
              <AlertTriangle size={20} className="text-amber-500" /> Para atender
            </h2>
            <span className="text-sm text-slate-500">{al.length} avisos</span>
          </div>
          {al.length === 0 ? (
            <div className="flex items-center gap-3 px-5 py-8 text-emerald-700">
              <CheckCircle2 size={28} />
              <p className="font-semibold">¡Todo en orden! No hay nada vencido ni urgente.</p>
            </div>
          ) : (
            <ul className="max-h-[380px] divide-y divide-slate-100 overflow-y-auto">
              {al.map((a) => (
                <li key={a.id}>
                  <button onClick={() => navigate(a.target as never)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-slate-50">
                    <span className={clsx('h-3 w-3 shrink-0 rounded-full', LEVEL_STYLE[a.level].dot)} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-800">{a.title}</p>
                      <p className="truncate text-sm text-slate-500">{a.target === 'gastos' ? `Vence ${fmtDate(a.detail)} (${relativeDays(a.detail)})` : a.detail}</p>
                    </div>
                    <Money value={a.amount} currency={a.currency} className="shrink-0 font-bold text-slate-800" />
                    <span className="hidden sm:inline">
                      <LevelBadge level={a.level} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* ---------- Dólar ---------- */}
        <DolarCard />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* ---------- Gráfico ---------- */}
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold text-slate-900">📈 Próximos 6 meses</h2>
            <button onClick={() => navigate('proyeccion')} className="flex items-center gap-1 text-sm font-semibold text-brand-700">
              Ver proyección <ArrowRight size={16} />
            </button>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={proj.map((p) => ({ mes: monthShort(p.month), Ingresos: p.incomes, Gastos: p.expenses, 'Me queda': p.closing }))}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="mes" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickFormatter={compactMoney} tickLine={false} axisLine={false} fontSize={12} width={56} />
                <Tooltip formatter={(v) => money(Number(v))} />
                <Legend />
                <Bar dataKey="Ingresos" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Gastos" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                <Line dataKey="Me queda" stroke="#0d273c" strokeWidth={3} dot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* ---------- Próximos vencimientos ---------- */}
        <Card>
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="flex items-center gap-2 font-bold text-slate-900">
              <CalendarClock size={20} className="text-red-500" /> Próximos vencimientos
            </h2>
          </div>
          {upcoming.length === 0 ? (
            <p className="px-5 py-8 text-sm text-slate-500">No hay vencimientos en los próximos 15 días.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcoming.map((o) => (
                <li key={o.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="w-11 shrink-0 rounded-xl bg-slate-100 py-1 text-center">
                    <p className="text-lg font-bold leading-none text-slate-800">{o.dueDate.slice(8)}</p>
                    <p className="text-[10px] uppercase text-slate-500">{monthShort(o.month).slice(0, 3)}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-800">{o.rule.name}</p>
                    <p className="text-xs text-slate-500">{relativeDays(o.dueDate)}</p>
                  </div>
                  <button
                    onClick={() => openModal({ type: 'settle', ruleId: o.rule.id, month: o.month })}
                    className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-brand-100 hover:text-brand-800"
                  >
                    {money(o.amount, o.rule.currency)}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* ---------- Cuentas ---------- */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-bold text-slate-900">💳 Mis cuentas</h2>
          <button onClick={() => navigate('cuentas')} className="flex items-center gap-1 text-sm font-semibold text-brand-700">
            Ver todas <ArrowRight size={16} />
          </button>
        </div>
        <div className="flex gap-3 overflow-x-auto pb-2 md:grid md:grid-cols-3 lg:grid-cols-5">
          {liq.balances.map(({ account, balance }) => (
            <Card key={account.id} className="min-w-[160px] p-4" onClick={() => navigate('movimientos', account.id)}>
              <span className="mb-2 block h-1.5 w-10 rounded-full" style={{ background: account.color }} />
              <p className="truncate text-sm text-slate-500">{account.name}</p>
              <p className={clsx('text-lg font-bold tabular-nums', balance < 0 ? 'text-red-600' : 'text-slate-900')}>{money(balance, account.currency)}</p>
            </Card>
          ))}
        </div>
      </div>
      <p className="text-center text-xs text-slate-400">Los montos en dólares se convierten a pesos con el dólar {RATE_LABEL[data.settings.usdRateType]} ({money(rate)}). {monthName(cm)}.</p>
    </div>
  )
}

// Tarjeta principal en azul del estudio; las demás blancas con el color como señal
const TONES = {
  brand: { card: 'bg-brand-700 text-white border-brand-700', chip: 'bg-white/15 text-white', label: 'text-brand-100', value: 'text-white', sub: 'text-brand-200' },
  amber: { card: 'bg-white border-slate-200 border-t-4 border-t-amber-400', chip: 'bg-amber-50 text-amber-600', label: 'text-slate-600', value: 'text-slate-900', sub: 'text-slate-500' },
  red: { card: 'bg-white border-slate-200 border-t-4 border-t-red-500', chip: 'bg-red-50 text-red-600', label: 'text-slate-600', value: 'text-slate-900', sub: 'text-slate-500' },
  green: { card: 'bg-white border-slate-200 border-t-4 border-t-emerald-500', chip: 'bg-emerald-50 text-emerald-600', label: 'text-slate-600', value: 'text-slate-900', sub: 'text-slate-500' },
  negative: { card: 'bg-white border-slate-200 border-t-4 border-t-red-500', chip: 'bg-red-50 text-red-600', label: 'text-slate-600', value: 'text-red-600', sub: 'text-slate-500' },
}

const Kpi = ({ icon: Icon, label, value, sub, tone, onClick }: { icon: typeof Wallet; label: string; value: number; sub: string; tone: keyof typeof TONES; onClick: () => void }) => {
  const t = TONES[tone]
  return (
    <button onClick={onClick} className={clsx('rounded-2xl border p-4 text-left shadow-sm transition hover:shadow-md active:scale-[.99] md:p-5', t.card)}>
      <div className="mb-2 flex items-start gap-2">
        <span className={clsx('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', t.chip)}>
          <Icon size={18} />
        </span>
        <span className={clsx('text-[13px] font-semibold leading-tight md:text-sm', t.label)}>{label}</span>
      </div>
      <p className={clsx('whitespace-nowrap font-display text-lg font-extrabold tabular-nums tracking-tight sm:text-xl md:text-2xl 2xl:text-[28px]', t.value)}>{money(value)}</p>
      <p className={clsx('mt-1 truncate text-xs md:text-sm', t.sub)}>{sub}</p>
    </button>
  )
}

export const DolarCard = () => {
  const data = useData()
  const setRates = useStore((s) => s.setRates)
  const [loading, setLoading] = useState(false)
  const shown = ['oficial', 'blue', 'bolsa', 'tarjeta']
  const refresh = async () => {
    setLoading(true)
    try {
      setRates(await fetchUsdRates())
      toast('Cotización actualizada')
    } catch {
      toast('No se pudo actualizar la cotización', 'error')
    } finally {
      setLoading(false)
    }
  }
  return (
    <Card>
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h2 className="flex items-center gap-2 font-bold text-slate-900">
          <DollarSign size={20} className="text-emerald-600" /> Dólar hoy
        </h2>
        <button onClick={refresh} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Actualizar">
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>
      {data.usdRates.length === 0 ? (
        <div className="px-5 py-6 text-sm text-slate-500">
          Sin cotización todavía.{' '}
          <button className="font-semibold text-brand-700 underline" onClick={refresh}>
            Actualizar
          </button>
          <p className="mt-1">Se usa el valor manual: {money(data.settings.manualUsdRate)}</p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {data.usdRates
            .filter((r) => shown.includes(r.casa))
            .map((r) => (
              <li key={r.casa} className={clsx('flex items-center justify-between px-5 py-3', data.settings.usdRateType === r.casa && 'bg-emerald-50/60')}>
                <span className="font-medium text-slate-700">
                  {RATE_LABEL[r.casa] ?? r.nombre}
                  {data.settings.usdRateType === r.casa && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">EN USO</span>}
                </span>
                <span className="text-right text-sm tabular-nums">
                  <span className="text-slate-400">{money(r.compra)}</span> / <b className="text-slate-900">{money(r.venta)}</b>
                </span>
              </li>
            ))}
          <li className="px-5 py-2 text-[11px] text-slate-400">
            Compra / venta · Actualizado {data.usdRatesFetchedAt ? new Date(data.usdRatesFetchedAt).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' }) : ''}
          </li>
        </ul>
      )}
    </Card>
  )
}

const PrimerosPasos = () => {
  const data = useData()
  const [hidden, setHidden] = useState(() => localStorage.getItem('primeros-pasos-ok') === '1')
  if (data.isDemo || hidden) return null
  const steps = [
    { done: data.accounts.some((a) => a.initialBalance !== 0) || data.accounts.length > 1, title: 'Cargá tus cuentas y su saldo de hoy', text: 'Efectivo, bancos, Mercado Pago, dólares…', go: () => navigate('cuentas') },
    { done: data.rules.length > 0 || (data.invoices?.length ?? 0) > 0, title: 'Importá tu planilla de Excel', text: 'Comprobantes de ARCA y la grilla de gastos', go: () => navigate('importar') },
    { done: data.settings.notifyDevice, title: 'Activá los avisos en este dispositivo', text: 'Para que te avise vencimientos y cobros', go: () => navigate('config') },
    { done: !!data.settings.ownerName, title: 'Poné tu nombre y el del estudio', text: 'En Configuración', go: () => navigate('config') },
  ]
  if (steps.every((s) => s.done)) return null
  return (
    <Card className="border-brand-200 bg-brand-50/60 p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-bold text-slate-900">🚀 Primeros pasos ({steps.filter((s) => s.done).length} de {steps.length})</h2>
        <button
          className="text-sm text-slate-500 hover:text-slate-800"
          onClick={() => {
            localStorage.setItem('primeros-pasos-ok', '1')
            setHidden(true)
          }}
        >
          Ocultar
        </button>
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        {steps.map((s) => (
          <button key={s.title} onClick={s.go} className={clsx('flex items-center gap-3 rounded-xl border bg-white p-3 text-left transition hover:border-brand-400', s.done ? 'border-emerald-200 opacity-70' : 'border-slate-200')}>
            <CheckCircle2 className={s.done ? 'text-emerald-500' : 'text-slate-300'} size={24} />
            <span>
              <span className={clsx('block font-semibold', s.done && 'line-through')}>{s.title}</span>
              <span className="block text-xs text-slate-500">{s.text}</span>
            </span>
          </button>
        ))}
      </div>
    </Card>
  )
}
