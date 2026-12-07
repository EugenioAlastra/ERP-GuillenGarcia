import { useState } from 'react'
import clsx from 'clsx'
import { CheckCircle2, Pause, Plus, Receipt, Repeat, SkipForward, TrendingUp, Undo2 } from 'lucide-react'
import { useData, useStore } from '../store'
import { FREQ_LABEL, nextIncreaseMonth, occurrencesInRange, ruleAmountFor, toARS, usdRate, type Occurrence } from '../lib/engine'
import { addMonths, currentMonth, fmtDate, money, monthName, relativeDays, sum } from '../lib/utils'
import { Button, Card, CatIcon, EmptyState, LevelBadge, Money, PageHeader, Segmented, toast } from '../components/ui'
import { openModal } from '../components/forms'
import type { CategoryKind, RecurringRule } from '../lib/types'

export const Recurrentes = ({ kind }: { kind: CategoryKind }) => {
  const data = useData()
  const isIncome = kind === 'ingreso'
  const [tab, setTab] = useState<'pendientes' | 'fijos' | 'hechos'>('pendientes')
  const cm = currentMonth()
  const rate = usdRate(data.settings, data.usdRates)
  const rules = data.rules.filter((r) => r.kind === kind)
  const occ = occurrencesInRange(data, rules, data.settings.trackingStartMonth, addMonths(cm, 1))
  const pending = occ.filter((o) => o.status === 'pendiente')
  const done = occ.filter((o) => o.status !== 'pendiente').reverse()

  const overdue = pending.filter((o) => o.daysToDue < 0)
  const thisMonth = pending.filter((o) => o.month === cm && o.daysToDue >= 0)
  const nextMonth = pending.filter((o) => o.month > cm)

  const totalOf = (l: Occurrence[]) => sum(l.map((o) => toARS(o.amount, o.rule.currency, rate)))
  const monthlyTotal = sum(
    rules.filter((r) => r.active && r.frequency !== 'unica').map((r) => toARS(ruleAmountFor(r, cm, data.settings), r.currency, rate) / Math.max(1, { unica: 0, mensual: 1, bimestral: 2, trimestral: 3, cuatrimestral: 4, semestral: 6, anual: 12 }[r.frequency] || 1)),
  )

  return (
    <div>
      <PageHeader
        title={isIncome ? 'Ingresos y abonos' : 'Gastos fijos'}
        subtitle={isIncome ? 'Lo que cobrás todos los meses y lo que te falta cobrar' : 'Lo que pagás siempre, cuándo vence y cuánto va aumentando'}
        icon={isIncome ? Repeat : Receipt}
        actions={
          <>
            <Button variant="secondary" icon={Plus} onClick={() => openModal({ type: 'movement', movementType: kind })}>
              {isIncome ? 'Ingreso suelto' : 'Gasto suelto'}
            </Button>
            <Button icon={Plus} variant={isIncome ? 'success' : 'danger'} onClick={() => openModal({ type: 'rule', kind })}>
              {isIncome ? 'Nuevo abono / ingreso fijo' : 'Nuevo gasto fijo'}
            </Button>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label={isIncome ? 'Atrasados (sin cobrar)' : 'Vencidos (sin pagar)'} value={totalOf(overdue)} count={overdue.length} cls="bg-red-50 text-red-700" />
        <Tile label={isIncome ? 'Falta cobrar este mes' : 'Falta pagar este mes'} value={totalOf(thisMonth)} count={thisMonth.length} cls="bg-amber-50 text-amber-700" />
        <Tile label="Mes que viene" value={totalOf(nextMonth)} count={nextMonth.length} cls="bg-sky-50 text-sky-700" />
        <Tile label={isIncome ? 'Abonos por mes (promedio)' : 'Fijos por mes (promedio)'} value={monthlyTotal} count={rules.filter((r) => r.active).length} cls="bg-slate-100 text-slate-700" />
      </div>

      <Segmented
        className="mb-4"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'pendientes', label: isIncome ? `⏳ Por cobrar (${pending.length})` : `⏳ Por pagar (${pending.length})` },
          { value: 'fijos', label: isIncome ? `📋 Mis abonos (${rules.length})` : `📋 Mis gastos fijos (${rules.length})` },
          { value: 'hechos', label: isIncome ? '✅ Cobrados' : '✅ Pagados' },
        ]}
      />

      {tab === 'pendientes' &&
        (pending.length === 0 ? (
          <Card>
            <EmptyState
              icon={CheckCircle2}
              title={rules.length ? '¡Todo al día!' : isIncome ? 'Todavía no cargaste abonos' : 'Todavía no cargaste gastos fijos'}
              text={rules.length ? undefined : isIncome ? 'Cargá lo que te paga cada cliente por mes y el sistema te va a recordar cobrarlo.' : 'Cargá alquiler, sueldos, servicios, etc. y el sistema te avisa antes de que venzan.'}
              action={!rules.length && <Button icon={Plus} onClick={() => openModal({ type: 'rule', kind })}>Cargar el primero</Button>}
            />
          </Card>
        ) : (
          <div className="space-y-5">
            <OccList title={isIncome ? '🔴 Atrasados' : '🔴 Vencidos'} items={overdue} isIncome={isIncome} />
            <OccList title={`🟡 ${monthName(cm)}`} items={thisMonth} isIncome={isIncome} />
            <OccList title={`🔵 ${monthName(addMonths(cm, 1))}`} items={nextMonth} isIncome={isIncome} />
          </div>
        ))}

      {tab === 'fijos' && <RulesList rules={rules} />}

      {tab === 'hechos' && (
        <Card>
          {done.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="Todavía no hay registros" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {done.map((o) => (
                <DoneRow key={o.id} o={o} />
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  )
}

const Tile = ({ label, value, count, cls }: { label: string; value: number; count: number; cls: string }) => (
  <div className={clsx('rounded-2xl p-4', cls)}>
    <p className="text-sm font-semibold">{label}</p>
    <p className="text-xl font-extrabold tabular-nums text-slate-900">{money(value)}</p>
    <p className="text-xs opacity-80">{count} ítems</p>
  </div>
)

const OccList = ({ title, items, isIncome }: { title: string; items: Occurrence[]; isIncome: boolean }) => {
  const data = useData()
  const skip = useStore((s) => s.skipOccurrence)
  if (!items.length) return null
  return (
    <div>
      <h3 className="mb-2 font-bold text-slate-700">{title}</h3>
      <Card>
        <ul className="divide-y divide-slate-100">
          {items.map((o) => {
            const cat = data.categories.find((c) => c.id === o.rule.categoryId)
            const client = data.clients.find((c) => c.id === o.rule.clientId)
            return (
              <li key={o.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <CatIcon icon={cat?.icon} color={cat?.color} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-800">{o.rule.name}</p>
                  <p className="text-xs text-slate-500">
                    {isIncome ? 'Se cobra' : 'Vence'} el {fmtDate(o.dueDate)} ({relativeDays(o.dueDate)})
                    {client && !o.rule.name.includes(client.name) ? ` · ${client.name}` : ''}
                  </p>
                </div>
                <span className="hidden sm:inline">
                  <LevelBadge level={o.alert === 'urgente' ? 'urgente' : o.alert === 'aviso' ? 'aviso' : o.alert === 'proximo' ? 'proximo' : 'ok'} label={o.alert === 'urgente' ? (isIncome ? 'Atrasado' : 'Vencido') : o.alert === 'aviso' ? 'Ya vence' : o.alert === 'proximo' ? 'Se acerca' : 'Programado'} />
                </span>
                <Money value={o.amount} currency={o.rule.currency} className="shrink-0 text-right font-bold text-slate-900 sm:w-28" />
                <div className="flex w-full gap-2 sm:w-auto">
                  <Button size="sm" variant={isIncome ? 'success' : 'primary'} className="flex-1 sm:flex-none" onClick={() => openModal({ type: 'settle', ruleId: o.rule.id, month: o.month })}>
                    {isIncome ? 'Cobrado' : 'Pagado'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={SkipForward}
                    title="Saltear este mes"
                    onClick={() => {
                      if (confirm(`¿Saltear "${o.rule.name}" de ${monthName(o.month)}? (no se pagó/cobró y no se va a pagar/cobrar)`)) {
                        skip(o.rule, o.month)
                        toast('Salteado')
                      }
                    }}
                  />
                </div>
              </li>
            )
          })}
        </ul>
      </Card>
    </div>
  )
}

const DoneRow = ({ o }: { o: Occurrence }) => {
  const undo = useStore((s) => s.undoOccurrence)
  return (
    <li className="flex items-center gap-3 px-4 py-3 text-sm">
      <LevelBadge level={o.status === 'hecho' ? 'hecho' : o.status === 'facturado' ? 'pendiente' : 'ok'} label={o.status === 'hecho' ? (o.rule.kind === 'ingreso' ? 'Cobrado' : 'Pagado') : o.status === 'facturado' ? 'Facturado' : 'Salteado'} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-slate-800">{o.rule.name}</p>
        <p className="text-xs text-slate-500">
          {monthName(o.month)} {o.paidDate && `· ${fmtDate(o.paidDate)}`}
        </p>
      </div>
      {o.paidAmount != null && <Money value={o.paidAmount} currency={o.rule.currency} className="font-semibold" />}
      <button
        className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        title="Deshacer"
        onClick={() => {
          if (confirm('¿Deshacer? Vuelve a quedar pendiente y se borra el movimiento.')) {
            undo(o.id)
            toast('Deshecho')
          }
        }}
      >
        <Undo2 size={16} />
      </button>
    </li>
  )
}

export const RulesList = ({ rules, scenarioId }: { rules: RecurringRule[]; scenarioId?: string }) => {
  const data = useData()
  const cm = currentMonth()
  if (!rules.length)
    return (
      <Card>
        <EmptyState icon={Repeat} title="No hay nada cargado todavía" />
      </Card>
    )
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {rules.map((r) => {
        const cat = data.categories.find((c) => c.id === r.categoryId)
        const now = ruleAmountFor(r, cm, data.settings)
        const in6 = ruleAmountFor(r, addMonths(cm, 6), data.settings)
        const nextInc = nextIncreaseMonth(r)
        return (
          <Card key={r.id} className={clsx('p-4', !r.active && 'opacity-60')} onClick={() => openModal({ type: 'rule', kind: r.kind, id: r.id, scenarioId })}>
            <div className="flex items-start gap-3">
              <CatIcon icon={cat?.icon} color={cat?.color} />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-slate-900">{r.name}</p>
                <p className="text-xs text-slate-500">
                  {FREQ_LABEL[r.frequency]} · {r.kind === 'ingreso' ? 'cobro' : 'vence'} día {r.dueDay}
                  {r.endMonth ? ` · hasta ${monthName(r.endMonth)}` : ''}
                </p>
              </div>
              <div className="text-right">
                <p className="text-lg font-extrabold tabular-nums">{money(now, r.currency)}</p>
                {!r.active && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                    <Pause size={12} /> Pausado
                  </span>
                )}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              {r.increase.mode === 'ninguno' && <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-600">= Sigue igual</span>}
              {r.increase.mode === 'general' && (
                <span className="rounded-full bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700">
                  <TrendingUp size={12} className="mr-1 inline" />
                  Inflación {data.settings.inflationMonthlyPct}%/mes
                </span>
              )}
              {r.increase.mode === 'propio' && (
                <span className="rounded-full bg-violet-50 px-2.5 py-1 font-semibold text-violet-700">
                  <TrendingUp size={12} className="mr-1 inline" />+{r.increase.pct}% cada {r.increase.everyMonths} {r.increase.everyMonths === 1 ? 'mes' : 'meses'}
                </span>
              )}
              {nextInc && <span className="rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-700">Próximo aumento: {monthName(nextInc)}</span>}
              {in6 !== now && <span className="ml-auto text-slate-500">En 6 meses: <b>{money(in6, r.currency)}</b></span>}
            </div>
          </Card>
        )
      })}
    </div>
  )
}
