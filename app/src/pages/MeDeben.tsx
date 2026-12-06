import { useState } from 'react'
import clsx from 'clsx'
import { ChevronDown, FileDown, HandCoins, MessageCircle, Pencil, Plus } from 'lucide-react'
import { useData } from '../store'
import { debtsByClient, receivableBalance, toARS, usdRate, type DebtItem } from '../lib/engine'
import { fmtDate, money, sum } from '../lib/utils'
import { Button, Card, EmptyState, LEVEL_STYLE, LevelBadge, Money, PageHeader, Segmented } from '../components/ui'
import { openModal } from '../components/forms'
import { exportPDF } from '../lib/export'
import type { AppData, Client } from '../lib/types'

const KIND_TXT = { reintegro: 'Lo pagué yo', honorario: 'Honorario', otro: 'Otro' }

export const waLink = (phone: string | undefined, text: string) => {
  let p = (phone ?? '').replace(/\D/g, '')
  if (p && !p.startsWith('54')) p = `549${p.replace(/^0/, '')}`
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`
}

export const whatsappText = (data: AppData, client: Client | undefined, items: DebtItem[]) => {
  const rate = usdRate(data.settings, data.usdRates)
  const detalle = items.map((i) => `• ${fmtDate(i.date)} - ${i.description}: ${money(i.balance, i.currency)}`).join('\n')
  const total = money(sum(items.map((i) => toARS(i.balance, i.currency, rate))))
  return data.settings.whatsappTemplate
    .replace('{cliente}', client?.name.split(' ')[0] ?? '')
    .replace('{estudio}', data.settings.studioName)
    .replace('{detalle}', detalle)
    .replace('{total}', total)
}

export const clientStatementPDF = (data: AppData, client: Client | undefined, items: DebtItem[]) => {
  const rate = usdRate(data.settings, data.usdRates)
  return exportPDF(
    `Estado de cuenta - ${client?.name ?? 'cliente'}`,
    'Estado de cuenta',
    `${data.settings.studioName} · Cliente: ${client?.name ?? ''}${client?.cuit ? ` (CUIT ${client.cuit})` : ''}`,
    [
      {
        head: ['Fecha', 'Concepto', 'Tipo', 'Importe', 'Pagado', 'Saldo'],
        body: items.map((i) => [fmtDate(i.date), i.description, KIND_TXT[i.kind], money(i.amount, i.currency), money(i.paid, i.currency), money(i.balance, i.currency)]),
        foot: ['', 'TOTAL ADEUDADO', '', '', '', money(sum(items.map((i) => toARS(i.balance, i.currency, rate))))],
      },
    ],
  )
}

export const MeDeben = () => {
  const data = useData()
  const [filter, setFilter] = useState<'todos' | 'urgente' | 'aviso' | 'pendiente'>('todos')
  const [kind, setKind] = useState<'todos' | 'reintegro' | 'honorario'>('todos')
  const [showPaid, setShowPaid] = useState(false)
  const rate = usdRate(data.settings, data.usdRates)

  const groups = debtsByClient(data)
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => (filter === 'todos' || i.level === filter) && (kind === 'todos' || i.kind === kind || (kind === 'honorario' && i.kind === 'otro'))),
    }))
    .filter((g) => g.items.length)

  const all = debtsByClient(data).flatMap((g) => g.items)
  const total = sum(all.map((i) => toARS(i.balance, i.currency, rate)))
  const byLevel = (l: DebtItem['level']) => all.filter((i) => i.level === l)
  const paidRecv = data.receivables.filter((r) => receivableBalance(r) <= 0.009).sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div>
      <PageHeader
        title="Me deben"
        subtitle="Lo que pagaste por tus clientes y los honorarios que todavía no te pagaron"
        icon={HandCoins}
        actions={
          <Button icon={Plus} variant="warning" onClick={() => openModal({ type: 'receivable' })}>
            Anotar algo que me deben
          </Button>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <SummaryTile label="Total que me deben" value={money(total)} cls="bg-slate-900 text-white" />
        {(['urgente', 'aviso', 'pendiente'] as const).map((l) => (
          <button
            key={l}
            onClick={() => setFilter(filter === l ? 'todos' : l)}
            className={clsx('rounded-2xl border-2 p-4 text-left transition', LEVEL_STYLE[l].bg, filter === l ? 'border-slate-800' : LEVEL_STYLE[l].border)}
          >
            <p className={clsx('flex items-center gap-1.5 text-sm font-semibold', LEVEL_STYLE[l].text)}>
              <span className={clsx('h-2.5 w-2.5 rounded-full', LEVEL_STYLE[l].dot)} />
              {l === 'urgente' ? 'Urgentes' : l === 'aviso' ? 'Atención' : 'Recientes'}
            </p>
            <p className="text-xl font-extrabold tabular-nums text-slate-900">{money(sum(byLevel(l).map((i) => toARS(i.balance, i.currency, rate))))}</p>
            <p className="text-xs text-slate-500">{byLevel(l).length} ítems</p>
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { value: 'todos', label: 'Todo' },
            { value: 'reintegro', label: '🧾 Lo pagué yo' },
            { value: 'honorario', label: '💼 Honorarios' },
          ]}
        />
        {filter !== 'todos' && (
          <Button size="sm" variant="ghost" onClick={() => setFilter('todos')}>
            Quitar filtro ✕
          </Button>
        )}
      </div>

      {groups.length === 0 ? (
        <Card>
          <EmptyState icon={HandCoins} title="¡Nadie te debe nada! 🎉" text='Cuando pagues algo por un cliente, anotalo acá con el botón "Anotar algo que me deben" y te vamos a avisar para que no te olvides de cobrarlo.' />
        </Card>
      ) : (
        <div className="space-y-3">
          {groups.map((g) => (
            <ClientGroup key={g.clientId} data={data} clientId={g.clientId} items={g.items} worst={g.worst} total={sum(g.items.map((i) => toARS(i.balance, i.currency, rate)))} />
          ))}
        </div>
      )}

      <div className="mt-8">
        <button onClick={() => setShowPaid(!showPaid)} className="flex items-center gap-2 text-sm font-semibold text-slate-600">
          <ChevronDown size={18} className={clsx('transition', showPaid && 'rotate-180')} /> Ya cobrados ({paidRecv.length})
        </button>
        {showPaid && (
          <Card className="mt-3">
            <ul className="divide-y divide-slate-100">
              {paidRecv.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                  <LevelBadge level="hecho" label="Cobrado" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{data.clients.find((c) => c.id === r.clientId)?.name}</p>
                    <p className="truncate text-slate-500">{r.description}</p>
                  </div>
                  <span className="text-slate-500">{fmtDate(r.payments.at(-1)?.date)}</span>
                  <Money value={r.amount} currency={r.currency} className="font-semibold" />
                </li>
              ))}
              {paidRecv.length === 0 && <li className="px-4 py-4 text-sm text-slate-500">Todavía no hay cobros registrados.</li>}
            </ul>
          </Card>
        )}
      </div>
    </div>
  )
}

const SummaryTile = ({ label, value, cls }: { label: string; value: string; cls: string }) => (
  <div className={clsx('rounded-2xl p-4', cls)}>
    <p className="text-sm font-semibold opacity-80">{label}</p>
    <p className="text-xl font-extrabold tabular-nums md:text-2xl">{value}</p>
  </div>
)

const ClientGroup = ({ data, clientId, items, worst, total }: { data: AppData; clientId: string; items: DebtItem[]; worst: DebtItem['level']; total: number }) => {
  const [open, setOpen] = useState(worst !== 'pendiente')
  const client = data.clients.find((c) => c.id === clientId)
  return (
    <Card className={clsx('overflow-hidden border-l-4', { urgente: 'border-l-red-500', aviso: 'border-l-amber-400', pendiente: 'border-l-sky-400' }[worst])}>
      <div className="flex flex-wrap items-center gap-3 px-4 py-3">
        <button onClick={() => setOpen(!open)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <ChevronDown size={20} className={clsx('shrink-0 text-slate-400 transition', open && 'rotate-180')} />
          <div className="min-w-0">
            <p className="truncate font-bold text-slate-900">{client?.name ?? 'Sin cliente'}</p>
            <p className="text-sm text-slate-500">
              {items.length} {items.length === 1 ? 'ítem' : 'ítems'} · <LevelBadge level={worst} />
            </p>
          </div>
        </button>
        <p className="text-lg font-extrabold tabular-nums text-slate-900">{money(total)}</p>
        <div className="flex w-full gap-2 sm:w-auto">
          <a
            href={waLink(client?.phone, whatsappText(data, client, items))}
            target="_blank"
            rel="noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2 text-sm font-semibold text-white hover:brightness-95 sm:flex-none"
          >
            <MessageCircle size={16} /> WhatsApp
          </a>
          <Button size="sm" variant="secondary" icon={FileDown} className="flex-1 sm:flex-none" onClick={() => clientStatementPDF(data, client, items)}>
            PDF
          </Button>
        </div>
      </div>
      {open && (
        <ul className="divide-y divide-slate-100 border-t border-slate-100 bg-slate-50/50">
          {items.map((i) => (
            <li key={i.key} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
              <span className={clsx('h-2.5 w-2.5 shrink-0 rounded-full', LEVEL_STYLE[i.level].dot)} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-800">{i.description}</p>
                <p className="text-xs text-slate-500">
                  {KIND_TXT[i.kind]} · {fmtDate(i.date)} · hace {i.days} días
                  {i.paid > 0 && <> · pagó {money(i.paid, i.currency)} de {money(i.amount, i.currency)}</>}
                </p>
              </div>
              <Money value={i.balance} currency={i.currency} className="shrink-0 font-bold text-slate-900" />
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  variant="success"
                  onClick={() =>
                    i.source === 'abono' ? openModal({ type: 'settle', ruleId: i.occurrence!.rule.id, month: i.occurrence!.month }) : openModal({ type: 'payReceivable', id: i.key })
                  }
                >
                  Cobrar
                </Button>
                {i.source === 'receivable' && (
                  <Button size="sm" variant="ghost" icon={Pencil} onClick={() => openModal({ type: 'receivable', id: i.key })} aria-label="Editar" />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
