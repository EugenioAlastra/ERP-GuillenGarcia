import { useState, type ReactNode } from 'react'
import { Brand } from './Logo'
import { onboardingInProgress, STEPS } from '../pages/Bienvenida'
import clsx from 'clsx'
import {
  ArrowDownCircle,
  ArrowLeftRight,
  ArrowUpCircle,
  BarChart3,
  Cloud,
  CloudOff,
  FileSpreadsheet,
  HandCoins,
  LayoutDashboard,
  List,
  Menu,
  Plus,
  Receipt,
  Repeat,
  Settings,
  TrendingUp,
  Users,
  Upload,
  Wallet,
  X,
  type LucideIcon,
  LifeBuoy,
} from 'lucide-react'
import { navigate, type Route } from '../router'
import { useData } from '../store'
import { debts } from '../lib/engine'
import { openModal } from './forms'
import { Modal } from './ui'

interface NavItem {
  route: Route
  label: string
  icon: LucideIcon
  color: string
}

export const NAV: NavItem[] = [
  { route: 'inicio', label: 'Inicio', icon: LayoutDashboard, color: 'text-brand-600' },
  { route: 'medeben', label: 'Me deben', icon: HandCoins, color: 'text-amber-500' },
  { route: 'gastos', label: 'Gastos fijos', icon: Receipt, color: 'text-red-500' },
  { route: 'ingresos', label: 'Ingresos y abonos', icon: Repeat, color: 'text-emerald-600' },
  { route: 'proyeccion', label: 'Proyección', icon: TrendingUp, color: 'text-indigo-500' },
  { route: 'cuentas', label: 'Cuentas', icon: Wallet, color: 'text-sky-600' },
  { route: 'movimientos', label: 'Movimientos', icon: List, color: 'text-slate-600' },
  { route: 'clientes', label: 'Clientes', icon: Users, color: 'text-violet-600' },
  { route: 'reportes', label: 'Reportes', icon: BarChart3, color: 'text-cyan-600' },
  { route: 'facturacion', label: 'Comprobantes', icon: FileSpreadsheet, color: 'text-orange-500' },
  { route: 'importar', label: 'Importar planilla', icon: Upload, color: 'text-emerald-600' },
  { route: 'config', label: 'Configuración', icon: Settings, color: 'text-slate-500' },
  { route: 'ayuda', label: 'Ayuda', icon: LifeBuoy, color: 'text-brand-600' },
]

const BOTTOM: Route[] = ['inicio', 'medeben', 'proyeccion']

export const Layout = ({ route, children, cloud }: { route: Route; children: ReactNode; cloud: 'local' | 'ok' | 'saving' | 'error' }) => {
  const data = useData()
  const [quick, setQuick] = useState(false)
  const [more, setMore] = useState(false)
  const urgentCount = debts(data).filter((d) => d.level !== 'pendiente').length

  const badge = (r: Route) =>
    r === 'medeben' && urgentCount > 0 ? (
      <span className="ml-auto rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white">{urgentCount}</span>
    ) : null

  return (
    <div className="min-h-dvh bg-slate-50">
      {/* ---------- Barra lateral (computadora) ---------- */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="px-5 py-5">
          <Brand name={data.settings.studioName} sub="Finanzas del estudio" />
        </div>
        <div className="px-4 pb-3">
          <button
            onClick={() => setQuick(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 py-3 font-semibold text-white shadow-sm transition hover:bg-brand-800"
          >
            <Plus size={20} /> Cargar algo
          </button>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
          {NAV.map((n) => (
            <button
              key={n.route}
              onClick={() => navigate(n.route)}
              className={clsx(
                'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition',
                route === n.route ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-100',
              )}
            >
              <n.icon size={20} className={route === n.route ? 'text-brand-700' : n.color} />
              {n.label}
              {badge(n.route)}
            </button>
          ))}
        </nav>
        <CloudBadge cloud={cloud} />
      </aside>

      {/* ---------- Barra superior (celular) ---------- */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur md:hidden">
        <div className="max-w-[75vw]">
          <Brand name={data.settings.studioName} size="sm" />
        </div>
        <span className="text-slate-400">{cloud === 'local' ? <CloudOff size={18} /> : <Cloud size={18} className={cloud === 'error' ? 'text-red-500' : 'text-brand-600'} />}</span>
      </header>

      {data.isDemo && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-800 md:ml-64">
          👀 Estás viendo <b>datos de ejemplo</b>.{' '}
          <button className="font-semibold underline" onClick={() => navigate('bienvenida')}>
            Empezar con mis datos (guía paso a paso)
          </button>
        </div>
      )}
      {onboardingInProgress(data) && (
        <div className="flex items-center justify-center gap-2 border-b border-brand-200 bg-brand-50 px-4 py-2 text-center text-sm text-brand-800 md:ml-64">
          📋 Estás haciendo la guía de inicio (paso {(data.settings.onboardingStep ?? 0) + 1} de {STEPS.length}).
          <button className="font-semibold underline" onClick={() => navigate('bienvenida')}>
            Volver a la guía
          </button>
        </div>
      )}

      <div className="md:pl-64">
        <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 md:px-8 md:pb-10 md:pt-8">{children}</main>
      </div>

      {/* ---------- Barra inferior (celular) ---------- */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {BOTTOM.slice(0, 2).map((r) => (
          <BottomBtn key={r} item={NAV.find((n) => n.route === r)!} active={route === r} count={r === 'medeben' ? urgentCount : 0} />
        ))}
        <div className="flex items-center justify-center">
          <button
            onClick={() => setQuick(true)}
            className="-mt-7 flex h-16 w-16 items-center justify-center rounded-full bg-brand-700 text-white shadow-lg shadow-brand-700/30 ring-4 ring-white active:scale-95"
            aria-label="Cargar algo"
          >
            <Plus size={32} />
          </button>
        </div>
        <BottomBtn item={NAV.find((n) => n.route === 'proyeccion')!} active={route === 'proyeccion'} />
        <button onClick={() => setMore(true)} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold text-slate-500">
          <Menu size={22} />
          Más
        </button>
      </nav>

      {/* ---------- Menú "Más" (celular) ---------- */}
      {more && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 md:hidden" onClick={() => setMore(false)}>
          <div className="sheet-in absolute inset-x-0 bottom-0 rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <p className="text-lg font-bold">Todas las secciones</p>
              <button onClick={() => setMore(false)} className="rounded-full p-2 hover:bg-slate-100">
                <X size={20} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {NAV.map((n) => (
                <button
                  key={n.route}
                  onClick={() => {
                    setMore(false)
                    navigate(n.route)
                  }}
                  className={clsx('flex flex-col items-center gap-2 rounded-2xl border p-3 text-xs font-semibold', route === n.route ? 'border-brand-300 bg-brand-50' : 'border-slate-200')}
                >
                  <n.icon size={26} className={n.color} />
                  {n.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <QuickAdd open={quick} onClose={() => setQuick(false)} />
    </div>
  )
}

const BottomBtn = ({ item, active, count = 0 }: { item: NavItem; active: boolean; count?: number }) => (
  <button onClick={() => navigate(item.route)} className={clsx('relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold', active ? 'text-brand-700' : 'text-slate-500')}>
    <item.icon size={22} />
    {item.label}
    {count > 0 && <span className="absolute right-[22%] top-1 rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">{count}</span>}
  </button>
)

const CloudBadge = ({ cloud }: { cloud: 'local' | 'ok' | 'saving' | 'error' }) => {
  const map = {
    local: { icon: CloudOff, text: 'Guardado en este equipo', cls: 'text-slate-500' },
    ok: { icon: Cloud, text: 'Guardado en la nube', cls: 'text-brand-700' },
    saving: { icon: Cloud, text: 'Guardando…', cls: 'text-sky-600' },
    error: { icon: CloudOff, text: 'Sin conexión: se guarda al volver', cls: 'text-red-600' },
  }[cloud]
  return (
    <div className={clsx('flex items-center gap-2 border-t border-slate-100 px-5 py-3 text-xs font-medium', map.cls)}>
      <map.icon size={16} /> {map.text}
    </div>
  )
}

// ---------- "Cargar algo": accesos rápidos ----------
const QUICK = [
  { key: 'ingreso', title: 'Entró plata', text: 'Cobré algo, un ingreso', icon: ArrowDownCircle, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { key: 'gasto', title: 'Salió plata', text: 'Pagué algo, un gasto', icon: ArrowUpCircle, cls: 'bg-red-50 text-red-700 border-red-200' },
  { key: 'receivable', title: 'Pagué por un cliente', text: 'Queda en "Me deben"', icon: HandCoins, cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  { key: 'transferencia', title: 'Entre cuentas', text: 'Pasé plata de una a otra', icon: ArrowLeftRight, cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  { key: 'rule-gasto', title: 'Nuevo gasto fijo', text: 'Algo que pago siempre', icon: Receipt, cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  { key: 'rule-ingreso', title: 'Nuevo abono', text: 'Algo que cobro siempre', icon: Repeat, cls: 'bg-brand-50 text-brand-700 border-brand-200' },
] as const

const QuickAdd = ({ open, onClose }: { open: boolean; onClose: () => void }) => (
  <Modal open={open} onClose={onClose} title="¿Qué querés cargar?">
    <div className="grid grid-cols-2 gap-3">
      {QUICK.map((q) => (
        <button
          key={q.key}
          onClick={() => {
            onClose()
            if (q.key === 'receivable') openModal({ type: 'receivable' })
            else if (q.key === 'rule-gasto') openModal({ type: 'rule', kind: 'gasto' })
            else if (q.key === 'rule-ingreso') openModal({ type: 'rule', kind: 'ingreso' })
            else openModal({ type: 'movement', movementType: q.key })
          }}
          className={clsx('flex flex-col items-start gap-2 rounded-2xl border-2 p-4 text-left transition active:scale-[.98]', q.cls)}
        >
          <q.icon size={30} />
          <span className="font-bold leading-tight">{q.title}</span>
          <span className="text-xs opacity-80">{q.text}</span>
        </button>
      ))}
    </div>
  </Modal>
)
