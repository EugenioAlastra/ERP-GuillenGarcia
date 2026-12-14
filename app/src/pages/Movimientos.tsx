import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { ArrowLeftRight, FileDown, List, Plus, Sheet } from 'lucide-react'
import { useData } from '../store'
import { addMonths, currentMonth, fmtDate, money, monthName, monthOf, normalize, sum } from '../lib/utils'
import { Button, Card, CatIcon, EmptyState, Input, PageHeader, SearchInput, Select } from '../components/ui'
import { openModal } from '../components/forms'
import { exportExcel, exportPDF } from '../lib/export'

export const Movimientos = ({ accountParam }: { accountParam?: string }) => {
  const data = useData()
  const [month, setMonth] = useState<string>(currentMonth())
  const [accountId, setAccountId] = useState(accountParam ?? '')
  const [type, setType] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [q, setQ] = useState('')

  const list = useMemo(
    () =>
      data.movements
        .filter((m) => (!month || monthOf(m.date) === month) && (!accountId || m.accountId === accountId || m.toAccountId === accountId) && (!type || m.type === type) && (!categoryId || m.categoryId === categoryId))
        .filter((m) => {
          if (!q) return true
          const client = data.clients.find((c) => c.id === m.clientId)?.name ?? ''
          return normalize(`${m.description} ${client}`).includes(normalize(q))
        })
        .sort((a, b) => b.date.localeCompare(a.date)),
    [data, month, accountId, type, categoryId, q],
  )
  const accCur = (id: string) => data.accounts.find((a) => a.id === id)?.currency ?? 'ARS'
  const inARS = (m: (typeof list)[number]) => (accCur(m.accountId) === 'ARS' ? m.amount : 0)
  const tIn = sum(list.filter((m) => m.type === 'ingreso').map(inARS))
  const tOut = sum(list.filter((m) => m.type === 'gasto').map(inARS))

  const rows = () =>
    list.map((m) => ({
      Fecha: fmtDate(m.date),
      Tipo: m.type,
      Detalle: m.description,
      Categoría: data.categories.find((c) => c.id === m.categoryId)?.name ?? '',
      Cliente: data.clients.find((c) => c.id === m.clientId)?.name ?? '',
      Cuenta: data.accounts.find((a) => a.id === m.accountId)?.name ?? '',
      Moneda: accCur(m.accountId),
      Importe: m.type === 'gasto' ? -m.amount : m.amount,
    }))

  // agrupar por día
  const byDay = list.reduce<Record<string, typeof list>>((acc, m) => {
    ;(acc[m.date] ||= []).push(m)
    return acc
  }, {})

  return (
    <div>
      <PageHeader
        title="Movimientos"
        subtitle="Todo lo que entró y salió"
        icon={List}
        actions={
          <>
            <Button variant="secondary" icon={Sheet} onClick={() => exportExcel(`Movimientos ${month || 'todos'}`, [{ name: 'Movimientos', rows: rows() }])}>
              Excel
            </Button>
            <Button
              variant="secondary"
              icon={FileDown}
              onClick={() =>
                exportPDF(`Movimientos ${month || 'todos'}`, 'Movimientos', `${data.settings.studioName} · ${month ? monthName(month) : 'Todos'}`, [
                  { head: ['Fecha', 'Detalle', 'Categoría', 'Cuenta', 'Importe'], body: rows().map((r) => [r.Fecha, r.Detalle, r.Categoría, r.Cuenta, money(r.Importe, r.Moneda as 'ARS')]) },
                ], { landscape: true })
              }
            >
              PDF
            </Button>
            <Button icon={Plus} onClick={() => openModal({ type: 'movement' })}>
              Nuevo
            </Button>
          </>
        }
      />

      <Card className="mb-4 p-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <div className="flex gap-1">
            <Button variant="secondary" size="sm" onClick={() => setMonth(addMonths(month || currentMonth(), -1))}>
              ‹
            </Button>
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="py-2" />
            <Button variant="secondary" size="sm" onClick={() => setMonth(addMonths(month || currentMonth(), 1))}>
              ›
            </Button>
          </div>
          <Select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="py-2">
            <option value="">Todas las cuentas</option>
            {data.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
          <Select value={type} onChange={(e) => setType(e.target.value)} className="py-2">
            <option value="">Ingresos y gastos</option>
            <option value="ingreso">Solo ingresos</option>
            <option value="gasto">Solo gastos</option>
            <option value="transferencia">Transferencias</option>
          </Select>
          <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="py-2">
            <option value="">Todas las categorías</option>
            {data.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <SearchInput value={q} onChange={setQ} placeholder="Buscar detalle o cliente…" />
        </div>
        {month && (
          <button className="mt-2 text-xs font-semibold text-brand-700" onClick={() => setMonth('')}>
            Ver todos los meses
          </button>
        )}
      </Card>

      <div className="mb-4 grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-emerald-50 p-3">
          <p className="text-xs font-semibold text-emerald-700">Entró</p>
          <p className="font-extrabold tabular-nums text-slate-900 md:text-xl">{money(tIn)}</p>
        </div>
        <div className="rounded-2xl bg-red-50 p-3">
          <p className="text-xs font-semibold text-red-700">Salió</p>
          <p className="font-extrabold tabular-nums text-slate-900 md:text-xl">{money(tOut)}</p>
        </div>
        <div className="rounded-2xl bg-slate-100 p-3">
          <p className="text-xs font-semibold text-slate-600">Diferencia</p>
          <p className={clsx('font-extrabold tabular-nums md:text-xl', tIn - tOut < 0 ? 'text-red-600' : 'text-emerald-700')}>{money(tIn - tOut)}</p>
        </div>
      </div>

      {list.length === 0 ? (
        <Card>
          <EmptyState icon={List} title="No hay movimientos con estos filtros" />
        </Card>
      ) : (
        <div className="space-y-4">
          {Object.entries(byDay).map(([day, ms]) => (
            <div key={day}>
              <p className="mb-1.5 px-1 text-xs font-bold uppercase tracking-wide text-slate-500">{fmtDate(day)}</p>
              <Card>
                <ul className="divide-y divide-slate-100">
                  {ms.map((m) => {
                    const cat = data.categories.find((c) => c.id === m.categoryId)
                    const acc = data.accounts.find((a) => a.id === m.accountId)
                    const toAcc = data.accounts.find((a) => a.id === m.toAccountId)
                    const client = data.clients.find((c) => c.id === m.clientId)
                    return (
                      <li key={m.id}>
                        <button onClick={() => openModal({ type: 'movement', id: m.id })} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50">
                          {m.type === 'transferencia' ? (
                            <span className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                              <ArrowLeftRight size={18} />
                            </span>
                          ) : (
                            <CatIcon icon={cat?.icon} color={cat?.color} />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-slate-800">{m.description || cat?.name || 'Sin detalle'}</p>
                            <p className="truncate text-xs text-slate-500">
                              {m.type === 'transferencia' ? `${acc?.name} → ${toAcc?.name}` : acc?.name}
                              {client && ` · ${client.name}`}
                              {cat && m.type !== 'transferencia' && ` · ${cat.name}`}
                            </p>
                          </div>
                          <span className={clsx('shrink-0 font-bold tabular-nums', m.type === 'ingreso' ? 'text-emerald-700' : m.type === 'gasto' ? 'text-red-600' : 'text-sky-700')}>
                            {m.type === 'ingreso' ? '+' : m.type === 'gasto' ? '-' : ''}
                            {money(m.amount, acc?.currency)}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </Card>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
