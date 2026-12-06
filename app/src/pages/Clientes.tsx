import { useState } from 'react'
import clsx from 'clsx'
import { ArrowLeft, FileDown, HandCoins, MessageCircle, Pencil, Plus, Repeat, Users } from 'lucide-react'
import { useData } from '../store'
import { currentMonth, fmtDate, money, normalize, sum } from '../lib/utils'
import { debts, receivableBalance, ruleAmountFor, toARS, usdRate } from '../lib/engine'
import { Button, Card, EmptyState, LevelBadge, Money, PageHeader, SearchInput } from '../components/ui'
import { openModal } from '../components/forms'
import { navigate } from '../router'
import { clientStatementPDF, waLink, whatsappText } from './MeDeben'

export const Clientes = ({ clientId }: { clientId?: string }) => {
  if (clientId) return <ClienteDetalle id={clientId} />
  return <ClientesLista />
}

const ClientesLista = () => {
  const data = useData()
  const [q, setQ] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const rate = usdRate(data.settings, data.usdRates)
  const allDebts = debts(data)
  const cm = currentMonth()
  const clients = data.clients
    .filter((c) => (showArchived ? c.archived : !c.archived) && normalize(`${c.name} ${c.cuit ?? ''}`).includes(normalize(q)))
    .map((c) => {
      const d = allDebts.filter((x) => x.clientId === c.id)
      const abono = sum(data.rules.filter((r) => r.clientId === c.id && r.active && r.kind === 'ingreso').map((r) => toARS(ruleAmountFor(r, cm, data.settings), r.currency, rate)))
      return { c, debt: sum(d.map((x) => toARS(x.balance, x.currency, rate))), level: d.some((x) => x.level === 'urgente') ? 'urgente' : d.some((x) => x.level === 'aviso') ? 'aviso' : d.length ? 'pendiente' : 'ok', abono }
    })
    .sort((a, b) => b.debt - a.debt || a.c.name.localeCompare(b.c.name))

  return (
    <div>
      <PageHeader
        title="Clientes"
        subtitle={`${data.clients.filter((c) => !c.archived).length} clientes activos`}
        icon={Users}
        actions={
          <Button icon={Plus} onClick={() => openModal({ type: 'client' })}>
            Nuevo cliente
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="min-w-[240px] flex-1">
          <SearchInput value={q} onChange={setQ} placeholder="Buscar por nombre o CUIT…" />
        </div>
        <Button size="sm" variant="ghost" onClick={() => setShowArchived(!showArchived)}>
          {showArchived ? 'Ver activos' : 'Ver archivados'}
        </Button>
      </div>
      {clients.length === 0 ? (
        <Card>
          <EmptyState icon={Users} title="No hay clientes" action={<Button icon={Plus} onClick={() => openModal({ type: 'client' })}>Agregar cliente</Button>} />
        </Card>
      ) : (
        <Card>
          <ul className="divide-y divide-slate-100">
            {clients.map(({ c, debt, level, abono }) => (
              <li key={c.id}>
                <button onClick={() => navigate('clientes', c.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-100 font-bold text-violet-700">{c.name.charAt(0)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">{c.name}</p>
                    <p className="truncate text-xs text-slate-500">
                      {c.cuit || 'Sin CUIT'}
                      {abono > 0 && ` · Abono ${money(abono)}`}
                    </p>
                  </div>
                  {debt > 0 ? (
                    <div className="text-right">
                      <p className="font-bold tabular-nums text-slate-900">{money(debt)}</p>
                      <LevelBadge level={level as 'urgente'} label={level === 'urgente' ? 'Debe (urgente)' : 'Debe'} />
                    </div>
                  ) : (
                    <LevelBadge level="hecho" label="Al día" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

const ClienteDetalle = ({ id }: { id: string }) => {
  const data = useData()
  const client = data.clients.find((c) => c.id === id)
  if (!client) return <EmptyState icon={Users} title="Cliente no encontrado" />
  const rate = usdRate(data.settings, data.usdRates)
  const cm = currentMonth()
  const d = debts(data).filter((x) => x.clientId === id)
  const debtTotal = sum(d.map((x) => toARS(x.balance, x.currency, rate)))
  const rules = data.rules.filter((r) => r.clientId === id)
  const movements = data.movements.filter((m) => m.clientId === id).sort((a, b) => b.date.localeCompare(a.date))
  const recvs = data.receivables.filter((r) => r.clientId === id).sort((a, b) => b.date.localeCompare(a.date))
  const cobrado12 = sum(movements.filter((m) => m.type === 'ingreso').map((m) => m.amount))

  return (
    <div>
      <button onClick={() => navigate('clientes')} className="mb-3 flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-slate-800">
        <ArrowLeft size={16} /> Clientes
      </button>
      <PageHeader
        title={client.name}
        subtitle={[client.cuit, client.phone, client.email].filter(Boolean).join(' · ')}
        actions={
          <>
            <Button variant="secondary" icon={Pencil} onClick={() => openModal({ type: 'client', id })}>
              Editar
            </Button>
            <Button variant="warning" icon={HandCoins} onClick={() => openModal({ type: 'receivable', clientId: id })}>
              Anotar deuda
            </Button>
          </>
        }
      />
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className={clsx('p-4', debtTotal > 0 && 'border-amber-300 bg-amber-50')}>
          <p className="text-sm text-slate-500">Me debe</p>
          <p className="text-2xl font-extrabold tabular-nums">{money(debtTotal)}</p>
          {debtTotal > 0 && (
            <div className="mt-2 flex gap-2">
              <a href={waLink(client.phone, whatsappText(data, client, d))} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-1.5 text-sm font-semibold text-white">
                <MessageCircle size={15} /> Reclamar
              </a>
              <Button size="sm" variant="secondary" icon={FileDown} onClick={() => clientStatementPDF(data, client, d)}>
                PDF
              </Button>
            </div>
          )}
        </Card>
        <Card className="p-4">
          <p className="text-sm text-slate-500">Abono actual</p>
          <p className="text-2xl font-extrabold tabular-nums">{money(sum(rules.filter((r) => r.active && r.kind === 'ingreso').map((r) => toARS(ruleAmountFor(r, cm, data.settings), r.currency, rate))))}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-slate-500">Total cobrado (histórico)</p>
          <p className="text-2xl font-extrabold tabular-nums text-emerald-700">{money(cobrado12)}</p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h3 className="flex items-center gap-2 font-bold">
              <Repeat size={18} className="text-emerald-600" /> Abonos / ingresos fijos
            </h3>
            <Button size="sm" variant="ghost" icon={Plus} onClick={() => openModal({ type: 'rule', kind: 'ingreso', clientId: id })}>
              Agregar
            </Button>
          </div>
          <ul className="divide-y divide-slate-100">
            {rules.map((r) => (
              <li key={r.id}>
                <button className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-slate-50" onClick={() => openModal({ type: 'rule', kind: r.kind, id: r.id })}>
                  <span className="font-medium">{r.name}</span>
                  <Money value={ruleAmountFor(r, cm, data.settings)} currency={r.currency} className="font-bold" />
                </button>
              </li>
            ))}
            {rules.length === 0 && <li className="px-4 py-4 text-sm text-slate-500">Sin abonos cargados.</li>}
          </ul>
        </Card>

        <Card>
          <div className="border-b border-slate-100 px-4 py-3">
            <h3 className="flex items-center gap-2 font-bold">
              <HandCoins size={18} className="text-amber-500" /> Cosas que pagué por este cliente
            </h3>
          </div>
          <ul className="divide-y divide-slate-100">
            {recvs.map((r) => {
              const bal = receivableBalance(r)
              return (
                <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{r.description}</p>
                    <p className="text-xs text-slate-500">{fmtDate(r.date)}</p>
                  </div>
                  {bal > 0 ? (
                    <Button size="sm" variant="success" onClick={() => openModal({ type: 'payReceivable', id: r.id })}>
                      Cobrar {money(bal, r.currency)}
                    </Button>
                  ) : (
                    <LevelBadge level="hecho" label="Cobrado" />
                  )}
                </li>
              )
            })}
            {recvs.length === 0 && <li className="px-4 py-4 text-sm text-slate-500">Nada registrado.</li>}
          </ul>
        </Card>
      </div>

      <h3 className="mb-2 mt-6 font-bold text-slate-800">Movimientos con este cliente</h3>
      <Card>
        <ul className="divide-y divide-slate-100">
          {movements.slice(0, 50).map((m) => (
            <li key={m.id}>
              <button onClick={() => openModal({ type: 'movement', id: m.id })} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-slate-50">
                <span className="w-20 shrink-0 text-slate-500">{fmtDate(m.date)}</span>
                <span className="min-w-0 flex-1 truncate">{m.description}</span>
                <span className={clsx('font-semibold tabular-nums', m.type === 'ingreso' ? 'text-emerald-700' : 'text-red-600')}>
                  {m.type === 'ingreso' ? '+' : '-'}
                  {money(m.amount)}
                </span>
              </button>
            </li>
          ))}
          {movements.length === 0 && <li className="px-4 py-4 text-sm text-slate-500">Sin movimientos.</li>}
        </ul>
      </Card>
    </div>
  )
}
