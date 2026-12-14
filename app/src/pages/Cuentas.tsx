import clsx from 'clsx'
import { ArrowLeftRight, Plus, Wallet } from 'lucide-react'
import { useData } from '../store'
import { liquidity } from '../lib/engine'
import { money } from '../lib/utils'
import { Button, Card, PageHeader } from '../components/ui'
import { accountTypeLabel, openModal } from '../components/forms'
import { navigate } from '../router'
import { DolarCard } from './Inicio'

export const Cuentas = () => {
  const data = useData()
  const liq = liquidity(data)
  const archived = data.accounts.filter((a) => a.archived)
  return (
    <div>
      <PageHeader
        title="Cuentas"
        subtitle="Dónde está tu plata: efectivo, bancos, billeteras"
        icon={Wallet}
        actions={
          <>
            <Button variant="secondary" icon={ArrowLeftRight} onClick={() => openModal({ type: 'movement', movementType: 'transferencia' })}>
              Pasar entre cuentas
            </Button>
            <Button icon={Plus} onClick={() => openModal({ type: 'account' })}>
              Nueva cuenta
            </Button>
          </>
        }
      />

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <div className="rounded-3xl bg-gradient-to-br from-brand-600 to-brand-800 p-6 text-white shadow-lg lg:col-span-2">
          <p className="text-sm font-semibold opacity-80">Total que tengo (en pesos)</p>
          <p className="mt-1 text-4xl font-extrabold tabular-nums md:text-5xl">{money(liq.totalARS)}</p>
          <div className="mt-4 flex flex-wrap gap-6 text-sm">
            <div>
              <p className="opacity-70">En pesos</p>
              <p className="text-lg font-bold tabular-nums">{money(liq.ars)}</p>
            </div>
            <div>
              <p className="opacity-70">En dólares</p>
              <p className="text-lg font-bold tabular-nums">
                {money(liq.usd, 'USD')} <span className="text-sm font-medium opacity-70">≈ {money(liq.usd * liq.rate)}</span>
              </p>
            </div>
          </div>
        </div>
        <DolarCard />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {liq.balances.map(({ account, balance }) => {
          const share = liq.totalARS > 0 ? ((account.currency === 'USD' ? balance * liq.rate : balance) / liq.totalARS) * 100 : 0
          return (
            <Card key={account.id} className="overflow-hidden">
              <div className="h-2" style={{ background: account.color }} />
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900">{account.name}</p>
                    <p className="text-xs text-slate-500">
                      {accountTypeLabel(account.type)} · {account.currency === 'USD' ? 'Dólares' : 'Pesos'}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{Math.max(0, Math.round(share))}%</span>
                </div>
                <p className={clsx('mt-3 text-2xl font-extrabold tabular-nums', balance < 0 ? 'text-red-600' : 'text-slate-900')}>{money(balance, account.currency)}</p>
                {account.currency === 'USD' && <p className="text-xs text-slate-500">≈ {money(balance * liq.rate)}</p>}
                <div className="mt-3 flex gap-2">
                  <Button size="sm" variant="secondary" className="flex-1" onClick={() => navigate('movimientos', account.id)}>
                    Ver movimientos
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => openModal({ type: 'account', id: account.id })}>
                    Editar / ajustar
                  </Button>
                </div>
              </div>
            </Card>
          )
        })}
        <button
          onClick={() => openModal({ type: 'account' })}
          className="flex min-h-[170px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 text-slate-500 transition hover:border-brand-400 hover:text-brand-700"
        >
          <Plus size={28} />
          <span className="font-semibold">Agregar cuenta</span>
        </button>
      </div>
      {archived.length > 0 && <p className="mt-6 text-sm text-slate-500">Cuentas archivadas: {archived.map((a) => a.name).join(', ')}</p>}
    </div>
  )
}
