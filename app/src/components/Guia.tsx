// "Cómo se usa en el día a día": se muestra al final de la guía de inicio y en Ayuda.
import { BellRing, CalendarCheck, FileSpreadsheet, HandCoins, Plus, Repeat, TrendingUp, type LucideIcon } from 'lucide-react'
import clsx from 'clsx'
import { navigate, type Route } from '../router'

export type HowTo = { icon: LucideIcon; tone: string; when: string; what: string; steps: string[]; route?: Route; cta?: string }

export const DAILY: HowTo[] = [
  {
    icon: Plus,
    tone: 'bg-brand-50 text-brand-700',
    when: 'Cobré o pagué algo',
    what: 'Botón «Cargar algo» (en el celular, el + grande del medio).',
    steps: ['Elegí qué fue: cobro, gasto, transferencia o algo que pagaste por un cliente.', 'Poné el monto y de qué cuenta salió o a cuál entró.', 'Listo: el saldo de la cuenta se actualiza solo.'],
  },
  {
    icon: CalendarCheck,
    tone: 'bg-red-50 text-red-600',
    when: 'Vence un gasto fijo',
    what: 'Aparece en Inicio, en «Para atender», y en Gastos fijos.',
    steps: ['Cuando lo pagues, tocá «Pagado» y elegí la cuenta.', 'Si este mes no corresponde, tocá el botón ⏭ (saltear este mes).', 'El mes que viene vuelve a aparecer solo, con el aumento que corresponda.'],
    route: 'gastos',
    cta: 'Ver gastos fijos',
  },
  {
    icon: Repeat,
    tone: 'bg-emerald-50 text-emerald-600',
    when: 'Un cliente me pagó el abono',
    what: 'En «Ingresos y abonos» están los abonos del mes.',
    steps: ['Tocá «Cobrado» en el abono y elegí a qué cuenta entró.', 'Si no te paga, a los días configurados pasa a «Me deben».'],
    route: 'ingresos',
    cta: 'Ver abonos',
  },
  {
    icon: HandCoins,
    tone: 'bg-amber-50 text-amber-600',
    when: 'Pagué algo por un cliente',
    what: 'Anotalo en «Me deben» para que la app te avise que lo tenés que cobrar.',
    steps: [
      'Tocá «Anotar algo que me deben»: cliente, qué pagaste y cuánto.',
      'Con el tiempo se pone 🟡 y después 🔴 para que no se te pase.',
      'En cada cliente tenés los botones «WhatsApp» y «PDF» para mandarle el reclamo con el detalle.',
      'Cuando te pague, tocá «Cobrar» (puede ser una parte).',
    ],
    route: 'medeben',
    cta: 'Ver Me deben',
  },
  {
    icon: FileSpreadsheet,
    tone: 'bg-orange-50 text-orange-600',
    when: 'Empieza el mes',
    what: 'Subí el Excel de «Mis Comprobantes» de ARCA.',
    steps: ['En ARCA: Mis Comprobantes → Emitidos → elegí las fechas → Exportar a Excel.', 'En la app: Importar planilla → subí el archivo.', 'Solo se agregan las facturas nuevas; las que ya estaban no se repiten.'],
    route: 'importar',
    cta: 'Importar planilla',
  },
  {
    icon: TrendingUp,
    tone: 'bg-indigo-50 text-indigo-600',
    when: 'Quiero saber cómo voy a estar',
    what: 'En «Proyección» ves cuánto vas a tener mes a mes.',
    steps: ['Elegí cuántos meses mirar y la inflación que esperás.', 'Probá escenarios: «¿y si entra un cliente nuevo?», «¿y si aumenta el alquiler?».', 'Descargalo en Excel o PDF.'],
    route: 'proyeccion',
    cta: 'Ver proyección',
  },
  {
    icon: BellRing,
    tone: 'bg-sky-50 text-sky-600',
    when: 'Aumentó algo o cambió un precio',
    what: 'Editá el gasto o el abono.',
    steps: ['Cambiá el monto, o en «Aumentos que ya conozco» poné desde qué mes pasa a costar cuánto.', 'La proyección se recalcula sola.'],
    route: 'gastos',
    cta: 'Ver gastos fijos',
  },
]

export const COLORS_LEGEND = [
  { dot: 'bg-emerald-500', text: 'Al día, todo bien' },
  { dot: 'bg-amber-400', text: 'Atención: se acerca o ya pasó un tiempo' },
  { dot: 'bg-red-500', text: 'Urgente: vencido o hace mucho que no te pagan' },
]

export const HowToGrid = ({ compact }: { compact?: boolean }) => (
  <div className={clsx('grid gap-3', !compact && 'md:grid-cols-2')}>
    {DAILY.map((h) => (
      <div key={h.when} className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="mb-2 flex items-center gap-3">
          <span className={clsx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', h.tone)}>
            <h.icon size={20} />
          </span>
          <div className="min-w-0">
            <p className="font-bold text-slate-900">{h.when}</p>
            <p className="text-sm text-slate-500">{h.what}</p>
          </div>
        </div>
        <ol className="ml-1 space-y-1 text-sm text-slate-700">
          {h.steps.map((s, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-500">{i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
        {h.route && !compact && (
          <button onClick={() => navigate(h.route!)} className="mt-3 text-sm font-semibold text-brand-600 hover:text-brand-800">
            {h.cta} →
          </button>
        )}
      </div>
    ))}
  </div>
)

export const ColorsLegend = () => (
  <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-700">
    {COLORS_LEGEND.map((c) => (
      <span key={c.text} className="flex items-center gap-2">
        <span className={clsx('h-3 w-3 rounded-full', c.dot)} /> {c.text}
      </span>
    ))}
  </div>
)
