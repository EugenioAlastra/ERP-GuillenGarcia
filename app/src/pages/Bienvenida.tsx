// Guía de inicio: un paso a paso para cargar todo lo necesario desde el principio
// y entender cómo se usa la app. Recuerda en qué paso quedó (también en la nube).
import { useMemo, useState, type ReactNode } from 'react'
import clsx from 'clsx'
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  CalendarClock,
  Check,
  FileSpreadsheet,
  HandCoins,
  PartyPopper,
  Plus,
  Repeat,
  Store,
  Trash2,
  TrendingUp,
  Upload,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useData, useStore } from '../store'
import { liquidity, receivableBalance } from '../lib/engine'
import { newRule, SYS } from '../lib/defaults'
import { money, normalize, today, uid } from '../lib/utils'
import type { AccountType, AppData, Currency, Frequency, ReceivableKind } from '../lib/types'
import { navigate } from '../router'
import { Button, Field, Input, MoneyInput, Select, toast } from '../components/ui'
import { ACCOUNT_TYPES } from '../components/forms'
import { Emblem } from '../components/Logo'
import { ColorsLegend, HowToGrid } from '../components/Guia'
import { NotificationsCard } from './Config'

type Step = { key: string; icon: LucideIcon; title: string; subtitle: string; optional?: boolean }

export const STEPS: Step[] = [
  { key: 'hola', icon: PartyPopper, title: '¡Bienvenida!', subtitle: 'Te acompaño paso a paso para dejar todo listo' },
  { key: 'estudio', icon: Store, title: 'Vos y el estudio', subtitle: 'Para saludarte y para los reportes' },
  { key: 'cuentas', icon: Wallet, title: '¿Cuánta plata tenés hoy?', subtitle: 'Tus cuentas y el saldo de cada una' },
  { key: 'arca', icon: FileSpreadsheet, title: 'Tus facturas de ARCA', subtitle: 'Las traemos del Excel, sin cargarlas a mano', optional: true },
  { key: 'abonos', icon: Repeat, title: 'Lo que cobrás todos los meses', subtitle: 'Los abonos de tus clientes', optional: true },
  { key: 'gastos', icon: CalendarClock, title: 'Lo que pagás todos los meses', subtitle: 'Tus gastos fijos y cuándo vencen', optional: true },
  { key: 'medeben', icon: HandCoins, title: '¿Alguien te debe plata hoy?', subtitle: 'Lo que pagaste por clientes o te quedaron debiendo', optional: true },
  { key: 'avisos', icon: Bell, title: 'Avisos y aumentos', subtitle: 'Cuándo avisarte y cuánto suben las cosas' },
  { key: 'listo', icon: Check, title: '¡Listo! Así se usa', subtitle: 'Lo que vas a hacer en el día a día' },
]

const isEmpty = (d: AppData) =>
  !d.rules.length && !d.receivables.length && !d.movements.length && !(d.invoices?.length ?? 0) && d.accounts.every((a) => !a.initialBalance)

/** ¿Hay que llevarla a la guía? (cuenta nueva o recién vaciada, sin haber terminado la guía) */
export const shouldStartOnboarding = (d: AppData) => !d.isDemo && !d.settings.onboardingDone && isEmpty(d)
/** ¿Está haciendo la guía y salió a otra pantalla? */
export const onboardingInProgress = (d: AppData) => !d.isDemo && !d.settings.onboardingDone && (d.settings.onboardingStep ?? 0) > 0

export const Bienvenida = () => {
  const data = useData()
  const { update, resetEmpty } = useStore()
  const step = Math.min(data.isDemo ? 0 : (data.settings.onboardingStep ?? 0), STEPS.length - 1)
  const s = STEPS[step]
  const last = step === STEPS.length - 1

  const go = (n: number) => {
    update((d) => {
      d.settings.onboardingStep = Math.max(0, Math.min(STEPS.length - 1, n))
    })
    window.scrollTo({ top: 0 })
  }
  const next = () => {
    if (step === 0 && data.isDemo) {
      if (!confirm('Vamos a borrar los datos de ejemplo para que cargues los tuyos. ¿Seguimos?')) return
      resetEmpty()
      update((d) => {
        d.settings.onboardingStep = 1
      })
      return
    }
    if (last) return finish()
    go(step + 1)
  }
  const finish = () => {
    update((d) => {
      d.settings.onboardingDone = true
      d.settings.onboardingStep = 0
    })
    toast('¡Todo listo! Ya podés usar la app 🎉')
    navigate('inicio')
  }
  const exit = () => navigate('inicio')

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50">
      {/* Encabezado con progreso */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <Emblem className="h-8 w-8 shrink-0 text-brand-700" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-[13px] font-extrabold uppercase tracking-wide text-brand-700">Guía de inicio</p>
            <p className="text-xs text-slate-500">
              Paso {step + 1} de {STEPS.length}
            </p>
          </div>
          <button onClick={exit} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-800">
            <X size={16} /> <span className="hidden sm:inline">Salir y seguir después</span>
            <span className="sm:hidden">Salir</span>
          </button>
        </div>
        <div className="mx-auto flex max-w-3xl gap-1 px-4 pb-3">
          {STEPS.map((x, i) => (
            <button
              key={x.key}
              title={x.title}
              disabled={data.isDemo}
              onClick={() => go(i)}
              className={clsx('h-1.5 flex-1 rounded-full transition', i < step ? 'bg-brand-500' : i === step ? 'bg-brand-700' : 'bg-slate-200')}
            />
          ))}
        </div>
      </header>

      {/* Contenido */}
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-32 pt-6 md:pt-10">
        <div className="mb-6 flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-white">
            <s.icon size={24} />
          </span>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">{s.title}</h1>
            <p className="text-slate-500">
              {s.subtitle}
              {s.optional && <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500">si no tenés, salteá</span>}
            </p>
          </div>
        </div>

        {s.key === 'hola' && <StepHola />}
        {s.key === 'estudio' && <StepEstudio />}
        {s.key === 'cuentas' && <StepCuentas />}
        {s.key === 'arca' && <StepArca />}
        {s.key === 'abonos' && <StepAbonos />}
        {s.key === 'gastos' && <StepGastos />}
        {s.key === 'medeben' && <StepMeDeben />}
        {s.key === 'avisos' && <StepAvisos />}
        {s.key === 'listo' && <StepListo />}
      </main>

      {/* Botonera */}
      <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3">
          {step > 0 && !data.isDemo ? (
            <Button variant="secondary" icon={ArrowLeft} onClick={() => go(step - 1)}>
              <span className="hidden sm:inline">Atrás</span>
            </Button>
          ) : (
            <span />
          )}
          <div className="flex-1" />
          {s.optional && (
            <Button variant="ghost" onClick={next}>
              <span className="hidden sm:inline">No tengo / lo hago después</span>
              <span className="sm:hidden">Saltear</span>
            </Button>
          )}
          <Button size="lg" onClick={next} className="min-w-[150px]">
            {step === 0 ? (data.isDemo ? 'Borrar el ejemplo y empezar' : 'Empezar') : last ? 'Ir al inicio' : 'Siguiente'}
            {!last && <ArrowRight size={18} />}
          </Button>
        </div>
      </footer>
    </div>
  )
}

// ---------- Piezas comunes ----------
const Tip = ({ children }: { children: ReactNode }) => <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">💡 {children}</div>

const Box = ({ children, className }: { children: ReactNode; className?: string }) => <div className={clsx('rounded-2xl border border-slate-200 bg-white p-4 md:p-5', className)}>{children}</div>

const Loaded = ({ title, children, empty }: { title: string; children: ReactNode; empty: boolean }) =>
  empty ? null : (
    <Box>
      <p className="mb-2 text-sm font-bold text-slate-700">{title}</p>
      <ul className="divide-y divide-slate-100">{children}</ul>
    </Box>
  )

const Row = ({ title, detail, amount, onDelete }: { title: string; detail?: string; amount: string; onDelete: () => void }) => (
  <li className="flex items-center gap-3 py-2">
    <Check size={18} className="shrink-0 text-emerald-500" />
    <div className="min-w-0 flex-1">
      <p className="truncate font-semibold text-slate-800">{title}</p>
      {detail && <p className="truncate text-xs text-slate-500">{detail}</p>}
    </div>
    <span className="shrink-0 font-semibold tabular-nums text-slate-800">{amount}</span>
    <button onClick={onDelete} title="Borrar" className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600">
      <Trash2 size={16} />
    </button>
  </li>
)

/** Busca el cliente por nombre o lo crea */
const clientIdFor = (d: AppData, name: string) => {
  const n = normalize(name.trim())
  const found = d.clients.find((c) => normalize(c.name) === n)
  if (found) return found.id
  const id = uid()
  d.clients.push({ id, name: name.trim() })
  return id
}

const ClientsList = () => {
  const data = useData()
  return (
    <datalist id="onb-clientes">
      {data.clients.map((c) => (
        <option key={c.id} value={c.name} />
      ))}
    </datalist>
  )
}

const DAYS = Array.from({ length: 28 }, (_, i) => i + 1)

// ---------- Pasos ----------
const StepHola = () => {
  const data = useData()
  const items = [
    { icon: Wallet, tone: 'bg-brand-50 text-brand-700', t: 'Cuánto tenés', d: 'En cada cuenta y en total, en pesos y dólares.' },
    { icon: HandCoins, tone: 'bg-amber-50 text-amber-600', t: 'Quién te debe', d: 'Te avisa cuando un cliente no te pagó lo que adelantaste.' },
    { icon: CalendarClock, tone: 'bg-red-50 text-red-600', t: 'Qué vence', d: 'Gastos fijos con sus aumentos, para que no se te pase nada.' },
    { icon: TrendingUp, tone: 'bg-indigo-50 text-indigo-600', t: 'Cuánto vas a tener', d: 'Proyección mes a mes, con inflación y escenarios.' },
  ]
  return (
    <div className="space-y-5">
      <p className="text-lg text-slate-700">
        {data.settings.ownerName ? `Hola, ${data.settings.ownerName}. ` : 'Hola. '}
        Esta app ordena las finanzas del estudio en un solo lugar. Para que funcione bien, vamos a cargar lo que tenés hoy. Te lleva unos <b>10 a 15 minutos</b>.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((i) => (
          <Box key={i.t} className="flex gap-3">
            <span className={clsx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', i.tone)}>
              <i.icon size={20} />
            </span>
            <div>
              <p className="font-bold text-slate-900">{i.t}</p>
              <p className="text-sm text-slate-500">{i.d}</p>
            </div>
          </Box>
        ))}
      </div>
      <Box>
        <p className="mb-2 font-bold text-slate-900">📋 Tené a mano</p>
        <ul className="space-y-1.5 text-slate-700">
          <li>🏦 El saldo de hoy de tus bancos, Mercado Pago y billeteras (en el home banking o la app).</li>
          <li>📄 El Excel de «Mis Comprobantes» de ARCA, si querés traer tus facturas.</li>
          <li>🧾 Tus gastos fijos con lo que pagás y el día que vencen.</li>
          <li>🤝 Lo que te deben tus clientes hoy.</li>
        </ul>
      </Box>
      {data.isDemo ? (
        <Tip>Ahora la app tiene datos de ejemplo. Al empezar, se borran y cargás los tuyos.</Tip>
      ) : (
        <Tip>Podés salir cuando quieras: la guía recuerda en qué paso quedaste. Y todo lo que cargues se puede cambiar después.</Tip>
      )}
    </div>
  )
}

const StepEstudio = () => {
  const data = useData()
  const update = useStore((s) => s.update)
  const set = (k: 'ownerName' | 'studioName', v: string) =>
    update((d) => {
      d.settings[k] = v
    })
  return (
    <div className="space-y-5">
      <Box className="grid gap-4 md:grid-cols-2">
        <Field label="¿Cómo te llamás?" hint="Para saludarte al entrar">
          <Input value={data.settings.ownerName} onChange={(e) => set('ownerName', e.target.value)} placeholder="Tu nombre" autoFocus />
        </Field>
        <Field label="Nombre del estudio" hint="Sale en los reportes y en los mensajes a clientes">
          <Input value={data.settings.studioName} onChange={(e) => set('studioName', e.target.value)} />
        </Field>
      </Box>
    </div>
  )
}

const QUICK_ACCOUNTS: { label: string; name: string; type: AccountType; currency: Currency; color: string }[] = [
  { label: '🏦 Banco', name: 'Banco', type: 'banco', currency: 'ARS', color: '#0d273c' },
  { label: '📱 Mercado Pago', name: 'Mercado Pago', type: 'billetera', currency: 'ARS', color: '#0ea5e9' },
  { label: '📱 Otra billetera', name: 'Billetera', type: 'billetera', currency: 'ARS', color: '#7c3aed' },
  { label: '💵 Dólares', name: 'Dólares', type: 'efectivo', currency: 'USD', color: '#16a34a' },
  { label: '📈 Inversión', name: 'Plazo fijo / inversión', type: 'inversion', currency: 'ARS', color: '#ca8a04' },
]

const StepCuentas = () => {
  const data = useData()
  const update = useStore((s) => s.update)
  const accounts = data.accounts.filter((a) => !a.archived)
  const liq = liquidity(data)
  const edit = (id: string, p: Partial<(typeof accounts)[number]>) =>
    update((d) => {
      Object.assign(d.accounts.find((a) => a.id === id)!, p)
    })
  const add = (q: (typeof QUICK_ACCOUNTS)[number]) =>
    update((d) => {
      const n = d.accounts.filter((a) => a.name.startsWith(q.name)).length
      d.accounts.push({ id: uid(), name: n ? `${q.name} ${n + 1}` : q.name, type: q.type, currency: q.currency, initialBalance: 0, color: q.color })
    })
  const remove = (id: string) => {
    if (data.movements.some((m) => m.accountId === id || m.toAccountId === id)) return toast('Esta cuenta ya tiene movimientos: se puede archivar desde Cuentas', 'error')
    update((d) => {
      d.accounts = d.accounts.filter((a) => a.id !== id)
    })
  }
  return (
    <div className="space-y-5">
      <p className="text-slate-700">
        Cargá cada lugar donde tenés plata del estudio y <b>cuánto hay hoy</b>. Ponele el nombre que uses (por ejemplo «Galicia» o «Caja chica»). A partir de acá, la app suma y resta sola con lo que vayas cargando.
      </p>
      <div className="space-y-3">
        {accounts.map((a) => (
          <Box key={a.id} className="grid gap-3 md:grid-cols-[1.4fr_1fr_0.7fr_1.2fr_auto] md:items-end">
            <Field label="Nombre">
              <Input value={a.name} onChange={(e) => edit(a.id, { name: e.target.value })} />
            </Field>
            <Field label="Tipo">
              <Select value={a.type} onChange={(e) => edit(a.id, { type: e.target.value as AccountType })}>
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Moneda">
              <Select value={a.currency} onChange={(e) => edit(a.id, { currency: e.target.value as Currency })}>
                <option value="ARS">Pesos</option>
                <option value="USD">Dólares</option>
              </Select>
            </Field>
            <Field label="¿Cuánto hay hoy?">
              <MoneyInput value={a.initialBalance} currency={a.currency} onChange={(n) => edit(a.id, { initialBalance: n })} allowNegative />
            </Field>
            <button onClick={() => remove(a.id)} title="Borrar cuenta" className="justify-self-end rounded-lg p-2.5 text-slate-400 hover:bg-red-50 hover:text-red-600">
              <Trash2 size={18} />
            </button>
          </Box>
        ))}
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold text-slate-600">Agregar otra cuenta:</p>
        <div className="flex flex-wrap gap-2">
          {QUICK_ACCOUNTS.map((q) => (
            <button key={q.label} onClick={() => add(q)} className="flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:border-brand-400">
              <Plus size={14} /> {q.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-2xl bg-brand-700 p-4 text-white">
        <span className="font-semibold">Tenés hoy en total</span>
        <span className="font-display text-2xl font-extrabold tabular-nums">
          {money(liq.ars)}
          {liq.usd ? ` + ${money(liq.usd, 'USD')}` : ''}
        </span>
      </div>
      <Tip>No hace falta que sea exacto al centavo. Si después ves una diferencia, la corregís desde Cuentas.</Tip>
    </div>
  )
}

const StepArca = () => {
  const data = useData()
  const n = data.invoices?.length ?? 0
  const clients = new Set((data.invoices ?? []).map((i) => i.cuit || i.name)).size
  return (
    <div className="space-y-5">
      <p className="text-slate-700">Si facturás con ARCA, en vez de cargar las facturas una por una las traemos del Excel que te da ARCA. Así se crean tus clientes y queda anotado qué te deben.</p>
      <Box>
        <p className="mb-3 font-bold text-slate-900">Cómo bajar el Excel de ARCA</p>
        <ol className="space-y-2 text-slate-700">
          {[
            'Entrá a ARCA con tu CUIT y clave fiscal.',
            'Abrí el servicio «Mis Comprobantes».',
            'Elegí «Emitidos».',
            'Poné las fechas: te recomendamos los últimos 3 meses, así la app detecta tus abonos.',
            'Tocá «Buscar» y después el botón de Excel para descargarlo.',
          ].map((t, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white">{i + 1}</span>
              <span>{t}</span>
            </li>
          ))}
        </ol>
      </Box>
      {n > 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
          <Check size={22} />
          <span>
            Ya importaste <b>{n} comprobantes</b> de <b>{clients} clientes</b>. Podés subir otro archivo o seguir.
          </span>
        </div>
      )}
      <Button size="lg" icon={Upload} variant={n ? 'secondary' : 'primary'} className="w-full" onClick={() => navigate('importar')}>
        {n ? 'Subir otro Excel' : 'Subir el Excel de ARCA'}
      </Button>
      <Tip>Al terminar de importar volvés solo a esta guía. Si también tenés una planilla de Excel con tus gastos por mes, la podés subir en la misma pantalla.</Tip>
    </div>
  )
}

const StepAbonos = () => {
  const data = useData()
  const update = useStore((s) => s.update)
  const [client, setClient] = useState('')
  const [amount, setAmount] = useState(0)
  const [day, setDay] = useState(10)
  const [inc, setInc] = useState<'ninguno' | 'general'>('ninguno')
  const list = data.rules.filter((r) => r.kind === 'ingreso' && r.active)
  const add = () => {
    if (!client.trim() || !amount) return toast('Poné el cliente y el monto', 'error')
    update((d) => {
      const r = newRule('ingreso', d.settings)
      r.clientId = clientIdFor(d, client)
      r.name = `Abono ${client.trim()}`
      r.amount = amount
      r.dueDay = day
      r.categoryId = SYS.honorarios
      r.increase = { mode: inc, pct: 0, everyMonths: 3 }
      d.rules.push(r)
    })
    toast(`Agregado: abono de ${client.trim()}`)
    setClient('')
    setAmount(0)
  }
  return (
    <div className="space-y-5">
      <p className="text-slate-700">Son los clientes que te pagan lo mismo todos los meses. La app los pone solos en cada mes y te avisa si alguno no pagó.</p>
      <Box className="grid gap-3 md:grid-cols-[1.6fr_1fr_0.8fr_1.2fr] md:items-end">
        <ClientsList />
        <Field label="Cliente">
          <Input list="onb-clientes" value={client} onChange={(e) => setClient(e.target.value)} placeholder="Nombre del cliente" />
        </Field>
        <Field label="Cuánto paga por mes">
          <MoneyInput value={amount} onChange={setAmount} />
        </Field>
        <Field label="Día de cobro">
          <Select value={day} onChange={(e) => setDay(Number(e.target.value))}>
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="¿Lo vas aumentando?">
          <Select value={inc} onChange={(e) => setInc(e.target.value as 'ninguno' | 'general')}>
            <option value="ninguno">No, queda igual</option>
            <option value="general">Sí, con la inflación</option>
          </Select>
        </Field>
        <Button icon={Plus} className="md:col-span-4" onClick={add}>
          Agregar abono
        </Button>
      </Box>
      <Loaded title={`Abonos cargados (${list.length}) · ${money(list.reduce((t, r) => t + r.amount, 0))} por mes`} empty={!list.length}>
        {list.map((r) => (
          <Row
            key={r.id}
            title={data.clients.find((c) => c.id === r.clientId)?.name ?? r.name}
            detail={`Cobra el día ${r.dueDay}`}
            amount={money(r.amount, r.currency)}
            onDelete={() =>
              update((d) => {
                d.rules = d.rules.filter((x) => x.id !== r.id)
              })
            }
          />
        ))}
      </Loaded>
      {(data.invoices?.length ?? 0) > 0 && <Tip>Si importaste el Excel de ARCA, los abonos que se repetían ya aparecen acá. Revisá que estén todos.</Tip>}
    </div>
  )
}

const EXPENSE_CHIPS: { name: string; cat: string }[] = [
  { name: 'Alquiler', cat: 'cat-alquiler' },
  { name: 'Sueldos', cat: 'cat-sueldos' },
  { name: 'Cargas sociales (F.931)', cat: 'cat-cargas' },
  { name: 'Internet y teléfono', cat: 'cat-internet' },
  { name: 'Luz', cat: 'cat-servicios' },
  { name: 'Gas', cat: 'cat-servicios' },
  { name: 'Agua', cat: 'cat-servicios' },
  { name: 'Sistemas', cat: 'cat-software' },
  { name: 'Limpieza', cat: 'cat-limpieza' },
  { name: 'Ingresos Brutos', cat: 'cat-iibb' },
  { name: 'Autónomos / Monotributo', cat: 'cat-impuestos' },
  { name: 'Consejo profesional', cat: 'cat-consejo' },
  { name: 'Gastos bancarios', cat: 'cat-bancarios' },
]

const FREQS: { value: Frequency; label: string }[] = [
  { value: 'mensual', label: 'Todos los meses' },
  { value: 'bimestral', label: 'Cada 2 meses' },
  { value: 'trimestral', label: 'Cada 3 meses' },
  { value: 'semestral', label: 'Cada 6 meses' },
  { value: 'anual', label: 'Una vez por año' },
]

const StepGastos = () => {
  const data = useData()
  const update = useStore((s) => s.update)
  const [name, setName] = useState('')
  const [cat, setCat] = useState<string>(SYS.otrosGastos)
  const [amount, setAmount] = useState(0)
  const [day, setDay] = useState(10)
  const [freq, setFreq] = useState<Frequency>('mensual')
  const [inc, setInc] = useState<'ninguno' | 'general'>('general')
  const list = data.rules.filter((r) => r.kind === 'gasto' && r.active)
  const used = new Set(list.map((r) => normalize(r.name)))
  const add = () => {
    if (!name.trim() || !amount) return toast('Poné qué es y cuánto pagás', 'error')
    update((d) => {
      const r = newRule('gasto', d.settings)
      r.name = name.trim()
      r.amount = amount
      r.dueDay = day
      r.frequency = freq
      r.categoryId = d.categories.some((c) => c.id === cat) ? cat : SYS.otrosGastos
      r.increase = { mode: inc, pct: 0, everyMonths: 3 }
      const acc = d.accounts.find((a) => a.type === 'banco') ?? d.accounts[0]
      r.accountId = acc?.id
      d.rules.push(r)
    })
    toast(`Agregado: ${name.trim()}`)
    setName('')
    setAmount(0)
    setCat(SYS.otrosGastos)
  }
  return (
    <div className="space-y-5">
      <p className="text-slate-700">Cargá lo que pagás siempre. La app te avisa antes de que venza y lo usa para calcular cuánto te va a quedar.</p>
      <div>
        <p className="mb-2 text-sm font-semibold text-slate-600">Tocá uno para empezar más rápido:</p>
        <div className="flex flex-wrap gap-2">
          {EXPENSE_CHIPS.filter((c) => !used.has(normalize(c.name))).map((c) => (
            <button
              key={c.name}
              onClick={() => {
                setName(c.name)
                setCat(c.cat)
              }}
              className={clsx('rounded-full border px-3 py-1.5 text-sm font-semibold', name === c.name ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-brand-400')}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>
      <Box className="grid gap-3 md:grid-cols-3 md:items-end">
        <Field label="¿Qué es?" className="md:col-span-1">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Alquiler" />
        </Field>
        <Field label="¿Cuánto pagás?">
          <MoneyInput value={amount} onChange={setAmount} />
        </Field>
        <Field label="Día que vence">
          <Select value={day} onChange={(e) => setDay(Number(e.target.value))}>
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="¿Cada cuánto?">
          <Select value={freq} onChange={(e) => setFreq(e.target.value as Frequency)}>
            {FREQS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="¿Va aumentando?" className="md:col-span-2">
          <Select value={inc} onChange={(e) => setInc(e.target.value as 'ninguno' | 'general')}>
            <option value="general">Sí, con la inflación</option>
            <option value="ninguno">No, es siempre lo mismo</option>
          </Select>
        </Field>
        <Button icon={Plus} className="md:col-span-3" onClick={add}>
          Agregar gasto fijo
        </Button>
      </Box>
      <Loaded title={`Gastos fijos cargados (${list.length})`} empty={!list.length}>
        {list.map((r) => (
          <Row
            key={r.id}
            title={r.name}
            detail={`Vence el día ${r.dueDay} · ${FREQS.find((f) => f.value === r.frequency)?.label ?? ''}`}
            amount={money(r.amount, r.currency)}
            onDelete={() =>
              update((d) => {
                d.rules = d.rules.filter((x) => x.id !== r.id)
              })
            }
          />
        ))}
      </Loaded>
      <Tip>¿Ya sabés que algo aumenta en una fecha (por ejemplo, el alquiler en marzo)? Después, en Gastos fijos, editalo y usá «Aumentos que ya conozco».</Tip>
    </div>
  )
}

const StepMeDeben = () => {
  const data = useData()
  const { addReceivable, deleteReceivable } = useStore()
  const [client, setClient] = useState('')
  const [desc, setDesc] = useState('')
  const [amount, setAmount] = useState(0)
  const [date, setDate] = useState(today())
  const [kind, setKind] = useState<ReceivableKind>('reintegro')
  const update = useStore((s) => s.update)
  const open = useMemo(() => data.receivables.filter((r) => receivableBalance(r) > 0 && !r.invoice), [data.receivables])
  const add = () => {
    if (!client.trim() || !amount) return toast('Poné el cliente y el monto', 'error')
    let clientId = ''
    update((d) => {
      clientId = clientIdFor(d, client)
    })
    addReceivable({ clientId, kind, date, description: desc.trim() || (kind === 'reintegro' ? 'Pago por cuenta del cliente' : 'Honorarios impagos'), amount, currency: 'ARS', categoryId: kind === 'reintegro' ? SYS.reintegros : SYS.honorarios }, false)
    toast('Anotado en «Me deben»')
    setClient('')
    setDesc('')
    setAmount(0)
  }
  return (
    <div className="space-y-5">
      <p className="text-slate-700">
        Anotá lo que pagaste por un cliente y todavía no te devolvió (tasas, sellados, impuestos…) o honorarios que te quedaron debiendo. La app te va a avisar para que lo cobres.
      </p>
      <Box className="grid gap-3 md:grid-cols-2 md:items-end">
        <ClientsList />
        <Field label="Cliente">
          <Input list="onb-clientes" value={client} onChange={(e) => setClient(e.target.value)} placeholder="Nombre del cliente" />
        </Field>
        <Field label="¿Qué es?">
          <Select value={kind} onChange={(e) => setKind(e.target.value as ReceivableKind)}>
            <option value="reintegro">Algo que pagué yo por el cliente</option>
            <option value="honorario">Honorarios que no me pagó</option>
          </Select>
        </Field>
        <Field label="Detalle">
          <Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ej: Tasa municipal" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Monto">
            <MoneyInput value={amount} onChange={setAmount} />
          </Field>
          <Field label="¿Desde cuándo?">
            <Input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Button icon={Plus} className="md:col-span-2" onClick={add}>
          Anotar
        </Button>
      </Box>
      <Loaded title={`Anotado (${open.length}) · total ${money(open.reduce((t, r) => t + receivableBalance(r), 0))}`} empty={!open.length}>
        {open.map((r) => (
          <Row key={r.id} title={data.clients.find((c) => c.id === r.clientId)?.name ?? ''} detail={r.description} amount={money(receivableBalance(r), r.currency)} onDelete={() => deleteReceivable(r.id)} />
        ))}
      </Loaded>
      <Tip>La fecha importa: con ella la app sabe hace cuánto te deben y lo marca en 🟡 o 🔴.</Tip>
    </div>
  )
}

const StepAvisos = () => {
  const data = useData()
  const update = useStore((s) => s.update)
  const s = data.settings
  const setNum = (k: 'inflationMonthlyPct' | 'defaultAlertDays' | 'defaultUrgentDays' | 'defaultExpenseAlertDays', v: number) =>
    update((d) => {
      d.settings[k] = Number.isFinite(v) ? v : 0
    })
  return (
    <div className="space-y-5">
      <Box className="space-y-4">
        <p className="font-bold text-slate-900">📈 ¿Cuánto creés que van a subir las cosas por mes?</p>
        <div className="flex items-center gap-4">
          <input type="range" min={0} max={10} step={0.1} value={s.inflationMonthlyPct} onChange={(e) => setNum('inflationMonthlyPct', Number(e.target.value))} className="flex-1 accent-brand-700" />
          <span className="w-24 text-right font-display text-xl font-extrabold text-brand-700">{s.inflationMonthlyPct}%</span>
        </div>
        <p className="text-sm text-slate-500">Se usa para los gastos y abonos que marcaste que «van aumentando», y para la proyección. Lo podés cambiar cuando quieras.</p>
      </Box>
      <Box className="space-y-4">
        <p className="font-bold text-slate-900">🤝 Cuando un cliente te debe</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="🟡 Avisame a los … días">
            <Input type="number" min={1} value={s.defaultAlertDays} onChange={(e) => setNum('defaultAlertDays', Number(e.target.value))} />
          </Field>
          <Field label="🔴 Urgente a los … días">
            <Input type="number" min={1} value={s.defaultUrgentDays} onChange={(e) => setNum('defaultUrgentDays', Number(e.target.value))} />
          </Field>
        </div>
      </Box>
      <Box className="space-y-4">
        <p className="font-bold text-slate-900">🧾 Gastos fijos</p>
        <Field label="Avisame … días antes de que venzan">
          <Input type="number" min={0} value={s.defaultExpenseAlertDays} onChange={(e) => setNum('defaultExpenseAlertDays', Number(e.target.value))} />
        </Field>
      </Box>
      <NotificationsCard />
      <Tip>Los avisos aparecen siempre en Inicio, en «Para atender». Si además los activás acá, te llegan como notificación a este dispositivo. Hacelo también en el celular.</Tip>
    </div>
  )
}

const StepListo = () => {
  const data = useData()
  const liq = liquidity(data)
  const owed = data.receivables.reduce((t, r) => t + receivableBalance(r), 0)
  const summary = [
    { icon: Wallet, t: 'Cuentas', v: `${data.accounts.filter((a) => !a.archived).length} · ${money(liq.totalARS)}` },
    { icon: Repeat, t: 'Abonos', v: `${data.rules.filter((r) => r.kind === 'ingreso').length}` },
    { icon: CalendarClock, t: 'Gastos fijos', v: `${data.rules.filter((r) => r.kind === 'gasto').length}` },
    { icon: HandCoins, t: 'Me deben', v: money(owed) },
  ]
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {summary.map((x) => (
          <Box key={x.t}>
            <x.icon size={20} className="mb-1 text-brand-600" />
            <p className="text-sm text-slate-500">{x.t}</p>
            <p className="truncate font-bold text-slate-900">{x.v}</p>
          </Box>
        ))}
      </div>
      <div>
        <h2 className="mb-1 text-lg font-bold text-slate-900">Qué hacer en el día a día</h2>
        <p className="mb-3 text-slate-500">Con esto ya usás el 90% de la app.</p>
        <HowToGrid compact />
      </div>
      <Box>
        <p className="mb-2 font-bold text-slate-900">Los colores</p>
        <ColorsLegend />
      </Box>
      <Tip>Esta explicación queda siempre en el menú, en «Ayuda». Y en el celular, agregá la app a la pantalla de inicio para abrirla como cualquier otra.</Tip>
    </div>
  )
}
