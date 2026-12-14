import { useEffect, useState, type ReactNode } from 'react'
import clsx from 'clsx'
import { create } from 'zustand'
import {
  AlertTriangle,
  Award,
  Briefcase,
  Car,
  CheckCircle2,
  CircleDot,
  Clock,
  CreditCard,
  FileText,
  HandCoins,
  Home,
  Landmark,
  Monitor,
  MoreHorizontal,
  Pencil,
  PlusCircle,
  Receipt,
  Undo2,
  Users,
  Wallet,
  Wifi,
  X,
  Zap,
  Banknote,
  PiggyBank,
  ShoppingCart,
  Utensils,
  Plane,
  Heart,
  GraduationCap,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { money, parseAmount } from '../lib/utils'
import type { Currency } from '../lib/types'

// ---------- Iconos de categorías ----------
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  briefcase: Briefcase,
  'file-text': FileText,
  undo: Undo2,
  'plus-circle': PlusCircle,
  home: Home,
  users: Users,
  landmark: Landmark,
  zap: Zap,
  wifi: Wifi,
  monitor: Monitor,
  receipt: Receipt,
  award: Award,
  pencil: Pencil,
  car: Car,
  'credit-card': CreditCard,
  'hand-coins': HandCoins,
  more: MoreHorizontal,
  wallet: Wallet,
  banknote: Banknote,
  piggy: PiggyBank,
  cart: ShoppingCart,
  food: Utensils,
  travel: Plane,
  health: Heart,
  education: GraduationCap,
  tools: Wrench,
}

export const CatIcon = ({ icon, color, size = 18 }: { icon?: string; color?: string; size?: number }) => {
  const I = CATEGORY_ICONS[icon ?? 'more'] ?? MoreHorizontal
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-xl"
      style={{ background: `${color ?? '#94a3b8'}1f`, color: color ?? '#64748b', width: size + 16, height: size + 16 }}
    >
      <I size={size} />
    </span>
  )
}

// ---------- Toasts ----------
interface ToastState {
  items: { id: number; text: string; tone: 'ok' | 'error' }[]
  push: (text: string, tone?: 'ok' | 'error') => void
}
export const useToast = create<ToastState>((set) => ({
  items: [],
  push: (text, tone = 'ok') => {
    const id = Date.now() + Math.random()
    set((s) => ({ items: [...s.items, { id, text, tone }] }))
    setTimeout(() => set((s) => ({ items: s.items.filter((i) => i.id !== id) })), 3200)
  },
}))
export const toast = (text: string, tone: 'ok' | 'error' = 'ok') => useToast.getState().push(text, tone)

export const Toasts = () => {
  const items = useToast((s) => s.items)
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6">
      {items.map((t) => (
        <div
          key={t.id}
          className={clsx(
            'toast-in flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-lg',
            t.tone === 'ok' ? 'bg-slate-900' : 'bg-red-600',
          )}
        >
          {t.tone === 'ok' ? <CheckCircle2 size={18} className="text-emerald-400" /> : <AlertTriangle size={18} />}
          {t.text}
        </div>
      ))}
    </div>
  )
}

// ---------- Layout básicos ----------
export const Card = ({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) => (
  <div
    onClick={onClick}
    className={clsx(
      'rounded-2xl border border-slate-200/80 bg-white shadow-sm',
      onClick && 'cursor-pointer transition hover:border-brand-300 hover:shadow-md',
      className,
    )}
  >
    {children}
  </div>
)

export const PageHeader = ({ title, subtitle, icon: Icon, actions }: { title: string; subtitle?: string; icon?: LucideIcon; actions?: ReactNode }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div className="flex items-center gap-3">
      {Icon && (
        <span className="hidden h-11 w-11 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-sm sm:inline-flex">
          <Icon size={22} />
        </span>
      )}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-[28px]">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
      </div>
    </div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </div>
)

type BtnVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'success' | 'warning'
export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  className,
  ...rest
}: {
  children?: ReactNode
  variant?: BtnVariant
  size?: 'sm' | 'md' | 'lg'
  icon?: LucideIcon
} & React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    {...rest}
    className={clsx(
      'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50',
      {
        primary: 'bg-brand-700 text-white shadow-sm hover:bg-brand-800',
        secondary: 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
        danger: 'bg-red-600 text-white hover:bg-red-700',
        ghost: 'text-slate-600 hover:bg-slate-100',
        success: 'bg-emerald-600 text-white hover:bg-emerald-700',
        warning: 'bg-amber-500 text-white hover:bg-amber-600',
      }[variant],
      { sm: 'px-3 py-1.5 text-sm', md: 'px-4 py-2.5 text-sm', lg: 'px-5 py-3.5 text-base' }[size],
      className,
    )}
  >
    {Icon && <Icon size={size === 'sm' ? 16 : 18} />}
    {children}
  </button>
)

export const Modal = ({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}) => {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', h)
      document.body.style.overflow = ''
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-[2px] md:items-center md:p-6" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className={clsx(
          'sheet-in flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-2xl md:rounded-3xl',
          wide ? 'md:max-w-3xl' : 'md:max-w-lg',
        )}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          <button onClick={onClose} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>
  )
}

// ---------- Formularios ----------
export const Field = ({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) => (
  <label className={clsx('block', className)}>
    <span className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
  </label>
)

export const inputCls =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15'

export const Input = (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} className={clsx(inputCls, props.className)} />

export const Select = ({ children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...props} className={clsx(inputCls, 'appearance-none bg-[url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2716%27 height=%2716%27 fill=%27none%27 stroke=%27%2364748b%27 stroke-width=%272%27%3E%3Cpath d=%27m4 6 4 4 4-4%27/%3E%3C/svg%3E")] bg-[right_0.75rem_center] bg-no-repeat pr-9', props.className)}>
    {children}
  </select>
)

export const Textarea = (props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea rows={3} {...props} className={clsx(inputCls, props.className)} />
)

/** Campo de importe: muestra miles con punto y acepta coma decimal */
export const MoneyInput = ({
  value,
  onChange,
  currency = 'ARS',
  autoFocus,
  allowNegative,
}: {
  value: number
  onChange: (n: number) => void
  currency?: Currency
  autoFocus?: boolean
  allowNegative?: boolean
}) => {
  const fmt = (n: number) => (n ? n.toLocaleString('es-AR', { maximumFractionDigits: 2 }) : '')
  const [text, setText] = useState(fmt(value))
  useEffect(() => {
    if (parseAmount(text) !== value) setText(fmt(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-semibold text-slate-400">
        {currency === 'USD' ? 'US$' : '$'}
      </span>
      <input
        inputMode="decimal"
        autoFocus={autoFocus}
        value={text}
        placeholder="0"
        onChange={(e) => {
          setText(e.target.value)
          const n = parseAmount(e.target.value)
          onChange(allowNegative ? n : Math.abs(n))
        }}
        onBlur={() => setText(fmt(value))}
        className={clsx(inputCls, currency === 'USD' ? 'pl-12' : 'pl-8', 'text-lg font-semibold tabular-nums')}
      />
    </div>
  )
}

export const Segmented = <T extends string | number>({
  value,
  onChange,
  options,
  className,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode }[]
  className?: string
}) => (
  <div className={clsx('inline-flex flex-wrap rounded-xl bg-slate-100 p-1', className)}>
    {options.map((o) => (
      <button
        key={String(o.value)}
        type="button"
        onClick={() => onChange(o.value)}
        className={clsx(
          'rounded-lg px-3 py-1.5 text-sm font-semibold transition',
          value === o.value ? 'bg-white text-brand-800 shadow-sm' : 'text-slate-500 hover:text-slate-800',
        )}
      >
        {o.label}
      </button>
    ))}
  </div>
)

export const Toggle = ({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode }) => (
  <button type="button" onClick={() => onChange(!checked)} className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-700">
    <span className={clsx('relative h-6 w-11 rounded-full transition', checked ? 'bg-brand-600' : 'bg-slate-300')}>
      <span className={clsx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
    </span>
    {label}
  </button>
)

// ---------- Semáforo ----------
export type Level = 'ok' | 'pendiente' | 'proximo' | 'aviso' | 'urgente' | 'hecho'

export const LEVEL_STYLE: Record<Level, { bg: string; text: string; dot: string; label: string; border: string }> = {
  ok: { bg: 'bg-slate-100', text: 'text-slate-600', dot: 'bg-slate-400', label: 'Al día', border: 'border-slate-200' },
  pendiente: { bg: 'bg-sky-50', text: 'text-sky-700', dot: 'bg-sky-500', label: 'Pendiente', border: 'border-sky-200' },
  proximo: { bg: 'bg-sky-50', text: 'text-sky-700', dot: 'bg-sky-500', label: 'Se acerca', border: 'border-sky-200' },
  aviso: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500', label: 'Atención', border: 'border-amber-200' },
  urgente: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500', label: 'Urgente', border: 'border-red-200' },
  hecho: { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500', label: 'Listo', border: 'border-emerald-200' },
}

export const LevelBadge = ({ level, label }: { level: Level; label?: string }) => {
  const s = LEVEL_STYLE[level]
  const Icon = level === 'urgente' ? AlertTriangle : level === 'aviso' ? Clock : level === 'hecho' ? CheckCircle2 : CircleDot
  return (
    <span className={clsx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold', s.bg, s.text)}>
      <Icon size={13} />
      {label ?? s.label}
    </span>
  )
}

export const Money = ({ value, currency = 'ARS', className, colored }: { value: number; currency?: Currency; className?: string; colored?: boolean }) => (
  <span className={clsx('tabular-nums', colored && (value < 0 ? 'text-red-600' : 'text-emerald-700'), className)}>{money(value, currency)}</span>
)

export const EmptyState = ({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text?: string; action?: ReactNode }) => (
  <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
    <span className="mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
      <Icon size={28} />
    </span>
    <p className="font-semibold text-slate-700">{title}</p>
    {text && <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
)

export const SearchInput = ({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) => (
  <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder ?? 'Buscar…'} className={clsx(inputCls, 'py-2')} />
)
