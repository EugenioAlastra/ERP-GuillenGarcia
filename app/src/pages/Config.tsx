import { useEffect, useRef, useState } from 'react'
import { Bell, Cloud, Database, Download, FileUp, LogOut, Plus, RotateCcw, Settings, Sparkles, Tags, Upload } from 'lucide-react'
import { navigate } from '../router'
import { notificationsSupported, permission, requestPermission, testNotification } from '../lib/notify'
import { useData, useStore } from '../store'
import { Button, Card, CatIcon, Field, Input, PageHeader, Select, Textarea, Toggle, toast } from '../components/ui'
import { openModal } from '../components/forms'
import { RATE_LABEL } from '../lib/dolar'
import { downloadJSON } from '../lib/export'
import { cloudEnabled, currentEmail, getBackup, listBackups, signOut } from '../lib/cloud'
import { clearBase } from '../lib/sync'
import type { AppData, Settings as S, UsdRateType } from '../lib/types'

export const Config = () => {
  const data = useData()
  const { update, replaceAll, loadDemo } = useStore()
  const s = data.settings
  const set = (p: Partial<S>) =>
    update((d) => {
      Object.assign(d.settings, p)
    })
  const fileRef = useRef<HTMLInputElement>(null)

  return (
    <div className="space-y-6">
      <PageHeader title="Configuración" subtitle="Ajustes generales, alertas, categorías y copias de seguridad" icon={Settings} />

      {data.isDemo && (
        <Card className="border-amber-300 bg-amber-50 p-5">
          <h2 className="flex items-center gap-2 text-lg font-bold text-amber-900">
            <Sparkles size={20} /> Estás usando datos de ejemplo
          </h2>
          <p className="mt-1 text-amber-900/80">Cuando quieras empezar a usar el sistema con tus números reales, tocá el botón. Se borra todo lo de ejemplo.</p>
          <Button
            className="mt-3"
            variant="warning"
            onClick={() => navigate('bienvenida')}
          >
            Empezar con mis datos reales
          </Button>
        </Card>
      )}

      <Card className="p-5">
        <h2 className="mb-4 text-lg font-bold">🏢 Datos generales</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Nombre del estudio">
            <Input value={s.studioName} onChange={(e) => set({ studioName: e.target.value })} />
          </Field>
          <Field label="Tu nombre (para el saludo)">
            <Input value={s.ownerName} onChange={(e) => set({ ownerName: e.target.value })} />
          </Field>
          <Field label="Controlar fijos desde el mes" hint="Los gastos/abonos anteriores a este mes no aparecen como pendientes.">
            <Input type="month" value={s.trackingStartMonth} onChange={(e) => set({ trackingStartMonth: e.target.value })} />
          </Field>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="mb-4 text-lg font-bold">📈 Inflación y dólar</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Inflación estimada (% mensual)" hint="Se usa para los gastos/abonos que aumentan “con la inflación”.">
            <Input type="number" step="0.1" value={s.inflationMonthlyPct} onChange={(e) => set({ inflationMonthlyPct: Number(e.target.value) })} />
          </Field>
          <Field label="Dólar para convertir a pesos">
            <Select value={s.usdRateType} onChange={(e) => set({ usdRateType: e.target.value as UsdRateType })}>
              {['oficial', 'blue', 'bolsa', 'contadoconliqui', 'mayorista', 'tarjeta', 'manual'].map((k) => (
                <option key={k} value={k}>
                  {RATE_LABEL[k]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Valor manual del dólar" hint="Se usa si elegís “Manual” o si no hay conexión.">
            <Input type="number" value={s.manualUsdRate} onChange={(e) => set({ manualUsdRate: Number(e.target.value) })} />
          </Field>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="mb-1 text-lg font-bold">🔔 Alertas</h2>
        <p className="mb-4 text-sm text-slate-500">Valores por defecto. En cada deuda o gasto fijo los podés cambiar.</p>
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="🟡 “Me deben”: avisarme a los (días)">
            <Input type="number" min={0} value={s.defaultAlertDays} onChange={(e) => set({ defaultAlertDays: Number(e.target.value) })} />
          </Field>
          <Field label="🔴 “Me deben”: urgente a los (días)">
            <Input type="number" min={0} value={s.defaultUrgentDays} onChange={(e) => set({ defaultUrgentDays: Number(e.target.value) })} />
          </Field>
          <Field label="🧾 Gastos fijos: avisar (días antes)">
            <Input type="number" min={0} value={s.defaultExpenseAlertDays} onChange={(e) => set({ defaultExpenseAlertDays: Number(e.target.value) })} />
          </Field>
        </div>
        <Field label="💬 Mensaje de WhatsApp para reclamar" hint="Podés usar {cliente}, {estudio}, {detalle} y {total}." className="mt-4">
          <Textarea rows={5} value={s.whatsappTemplate} onChange={(e) => set({ whatsappTemplate: e.target.value })} />
        </Field>
      </Card>

      <NotificationsCard />

      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Tags size={20} /> Categorías
          </h2>
          <Button size="sm" icon={Plus} variant="secondary" onClick={() => openModal({ type: 'category' })}>
            Nueva
          </Button>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          {(['ingreso', 'gasto'] as const).map((k) => (
            <div key={k}>
              <p className="mb-2 text-sm font-semibold text-slate-500">{k === 'ingreso' ? 'De ingresos' : 'De gastos'}</p>
              <div className="flex flex-wrap gap-2">
                {data.categories
                  .filter((c) => c.kind === k)
                  .map((c) => (
                    <button key={c.id} onClick={() => openModal({ type: 'category', id: c.id })} className="flex items-center gap-2 rounded-xl border border-slate-200 py-1 pl-1 pr-3 text-sm hover:border-brand-400">
                      <CatIcon icon={c.icon} color={c.color} size={14} />
                      {c.name}
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="mb-1 flex items-center gap-2 text-lg font-bold">
          <Database size={20} /> Datos y copias de seguridad
        </h2>
        <p className="mb-4 text-sm text-slate-500">
          {cloudEnabled ? '✅ Tus datos se guardan en la nube y se hace una copia de seguridad automática por día.' : '⚠️ Por ahora los datos se guardan en este navegador. Descargá una copia de vez en cuando.'}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button icon={FileUp} onClick={() => navigate('importar')}>
            Importar planilla de Excel
          </Button>
          <Button variant="secondary" icon={Download} onClick={() => downloadJSON(`copia-finanzas-${new Date().toISOString().slice(0, 10)}`, data)}>
            Descargar copia
          </Button>
          <Button variant="secondary" icon={Upload} onClick={() => fileRef.current?.click()}>
            Restaurar desde archivo
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0]
              if (!f) return
              try {
                const parsed = JSON.parse(await f.text()) as AppData
                if (!parsed.accounts || !parsed.movements) throw new Error()
                if (confirm('¿Reemplazar todos los datos actuales por los del archivo?')) {
                  replaceAll({ ...parsed, updatedAt: new Date().toISOString() })
                  toast('Datos restaurados')
                }
              } catch {
                toast('El archivo no es una copia válida', 'error')
              }
              e.target.value = ''
            }}
          />
          <Button
            variant="ghost"
            icon={RotateCcw}
            onClick={() => {
              if (confirm('¿Cargar los datos de ejemplo? Se reemplaza todo lo actual.')) {
                loadDemo()
                toast('Datos de ejemplo cargados')
              }
            }}
          >
            Cargar datos de ejemplo
          </Button>
        </div>
        {cloudEnabled && <CloudBackups />}
      </Card>
    </div>
  )
}

const CloudBackups = () => {
  const replaceAll = useStore((s) => s.replaceAll)
  const [list, setList] = useState<{ id: string; created_at: string }[]>([])
  useEffect(() => {
    listBackups().then(setList)
  }, [])
  return (
    <div className="mt-5 border-t border-slate-100 pt-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="flex items-center gap-2 font-semibold">
          <Cloud size={18} /> Copias automáticas en la nube
        </p>
        <span className="ml-auto mr-2 hidden truncate text-xs text-slate-500 sm:inline">Entraste como {currentEmail()}</span>
        <Button size="sm" variant="ghost" icon={LogOut} onClick={() => {
            // En este dispositivo no queda nada guardado al salir
            clearBase()
            localStorage.removeItem('erp-finanzas')
            signOut().then(() => location.reload())
          }}>
          Cerrar sesión
        </Button>
      </div>
      <ul className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 text-sm">
        {list.map((b) => (
          <li key={b.id} className="flex items-center justify-between px-3 py-2">
            <span>Copia del {new Date(b.created_at).toLocaleDateString('es-AR')}</span>
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                if (!confirm('¿Volver a esta copia? Se reemplazan los datos actuales.')) return
                const d = await getBackup(b.id)
                if (d) {
                  replaceAll({ ...d, updatedAt: new Date().toISOString() })
                  toast('Copia restaurada')
                }
              }}
            >
              Restaurar
            </Button>
          </li>
        ))}
        {list.length === 0 && <li className="px-3 py-2 text-slate-500">Todavía no hay copias.</li>}
      </ul>
    </div>
  )
}

export const NotificationsCard = () => {
  const data = useData()
  const update = useStore((s) => s.update)
  const [perm, setPerm] = useState(permission())
  const on = data.settings.notifyDevice && perm === 'granted'
  const setOn = async (v: boolean) => {
    if (v && perm !== 'granted') {
      const p = await requestPermission()
      setPerm(p)
      if (p !== 'granted') {
        toast('El dispositivo no dio permiso para avisos. Revisá la configuración del navegador.', 'error')
        return
      }
    }
    update((d) => {
      d.settings.notifyDevice = v
    })
    if (v) toast('Avisos activados en este dispositivo')
  }
  return (
    <Card className="p-5">
      <h2 className="mb-1 flex items-center gap-2 text-lg font-bold">
        <Bell size={20} /> Avisos en este dispositivo
      </h2>
      <p className="mb-4 text-sm text-slate-500">
        Te llega una notificación cuando algo vence o un cliente pasa a amarillo o rojo. Activalo en cada dispositivo (computadora y celular). En el celular, primero agregá la app a la pantalla de inicio.
      </p>
      {!notificationsSupported() ? (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">Este navegador no permite avisos. En iPhone: abrí la app desde la pantalla de inicio.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          <Toggle checked={on} onChange={setOn} label={on ? 'Avisos activados' : 'Activar avisos'} />
          {on && (
            <Button size="sm" variant="secondary" onClick={() => testNotification()}>
              Probar un aviso
            </Button>
          )}
          {perm === 'denied' && <span className="text-sm text-red-600">El permiso está bloqueado en el navegador.</span>}
        </div>
      )}
    </Card>
  )
}
