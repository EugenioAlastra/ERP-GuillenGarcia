import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Brand } from './components/Logo'
import { Layout } from './components/Layout'
import { ModalHost } from './components/forms'
import { Button, Field, Input, Toasts } from './components/ui'
import { navigate, useRoute } from './router'
import { upgrade, useStore } from './store'
import { cloudEnabled, ConflictError, getSession, loadCloud, onAuthChange, saveCloud, signIn, type Remote } from './lib/cloud'
import { mergeData, readBase, sameData, writeBase } from './lib/sync'
import { fetchUsdRates } from './lib/dolar'
import { notifyAlerts } from './lib/notify'
import { Inicio } from './pages/Inicio'
import { MeDeben } from './pages/MeDeben'
import { Recurrentes } from './pages/Recurrentes'
import { Proyeccion } from './pages/Proyeccion'
import { Cuentas } from './pages/Cuentas'
import { Movimientos } from './pages/Movimientos'
import { Clientes } from './pages/Clientes'
import { Reportes } from './pages/Reportes'
import { Facturacion } from './pages/Facturacion'
import { Config } from './pages/Config'
import { Importar } from './pages/Importar'
import { Ayuda } from './pages/Ayuda'
import { Bienvenida, shouldStartOnboarding } from './pages/Bienvenida'

type CloudStatus = 'local' | 'ok' | 'saving' | 'error'

export default function App() {
  const { route, param } = useRoute()
  const [auth, setAuth] = useState<'checking' | 'login' | 'ready'>(cloudEnabled ? 'checking' : 'ready')
  const [cloud, setCloud] = useState<CloudStatus>('local')

  // Cotización del dólar (se actualiza si tiene más de 1 hora)
  useEffect(() => {
    const { data, setRates } = useStore.getState()
    const age = data.usdRatesFetchedAt ? Date.now() - new Date(data.usdRatesFetchedAt).getTime() : Infinity
    if (age > 3600_000) fetchUsdRates().then(setRates).catch(() => {})
  }, [])

  // Avisos en el dispositivo: al abrir, al volver a la app y cada 30 minutos
  useEffect(() => {
    const run = () => notifyAlerts(useStore.getState().data).catch(() => {})
    const t0 = setTimeout(run, 2500)
    const iv = setInterval(run, 30 * 60_000)
    const vis = () => document.visibilityState === 'visible' && run()
    document.addEventListener('visibilitychange', vis)
    return () => {
      clearTimeout(t0)
      clearInterval(iv)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [])

  // Sesión en la nube
  useEffect(() => {
    if (!cloudEnabled) return
    getSession().then((s) => setAuth(s ? 'ready' : 'login'))
    const off = onAuthChange((s) => setAuth(s ? 'ready' : 'login'))
    return () => {
      off()
    }
  }, [])

  // Sincronización con los datos compartidos del estudio
  useEffect(() => {
    if (!cloudEnabled || auth !== 'ready') return
    const st = useStore.getState
    let base = readBase()
    let busy = false
    let again = false
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const takeRemote = (r: Remote) => {
      st().replaceAll(upgrade(r.data))
      base = { version: r.version, data: r.data }
    }

    const sync = async () => {
      if (stopped) return
      if (busy) {
        again = true
        return
      }
      busy = true
      try {
        for (let i = 0; i < 4; i++) {
          const local = st().data
          if (!base) {
            // Primera vez en este dispositivo: manda lo que hay en la nube
            const r = await loadCloud()
            if (r && r !== 'unchanged') {
              takeRemote(r)
              continue
            }
            base = { version: await saveCloud(local, null), data: local }
            break
          }
          if (sameData(local, base.data)) {
            // Nada propio para guardar: ¿alguien más cambió algo?
            const r = await loadCloud(base.version)
            if (r === 'unchanged' || !r) break
            if (!sameData(st().data, local)) continue
            takeRemote(r)
            continue
          }
          try {
            base = { version: await saveCloud(local, base.version), data: local }
            break
          } catch (e) {
            if (!(e instanceof ConflictError) || !e.current) throw e
            // Otra persona guardó antes: se combinan los cambios de las dos
            const merged = mergeData(base.data, st().data, e.current.data)
            base = { version: e.current.version, data: e.current.data }
            st().replaceAll(merged)
          }
        }
        if (base) writeBase(base.version, base.data)
        setCloud(base && sameData(st().data, base.data) ? 'ok' : 'saving')
      } catch {
        setCloud('error')
      } finally {
        busy = false
        if (again) {
          again = false
          setTimeout(sync, 300)
        }
      }
    }

    sync()
    const unsub = useStore.subscribe((s, prev) => {
      if (s.data === prev.data || (base && s.data === base.data)) return
      setCloud('saving')
      clearTimeout(timer)
      timer = setTimeout(sync, 1000)
    })
    // Trae lo que cambian los demás: cada 15 segundos y al volver a la app
    const iv = setInterval(() => document.visibilityState === 'visible' && sync(), 15_000)
    const onShow = () => document.visibilityState === 'visible' && sync()
    document.addEventListener('visibilitychange', onShow)
    window.addEventListener('focus', onShow)
    return () => {
      stopped = true
      clearTimeout(timer)
      clearInterval(iv)
      unsub()
      document.removeEventListener('visibilitychange', onShow)
      window.removeEventListener('focus', onShow)
    }
  }, [auth])

  // Cuenta nueva o recién vaciada: la llevamos a la guía de inicio (una vez por sesión)
  useEffect(() => {
    if (auth !== 'ready') return
    const check = () => {
      if (sessionStorage.getItem('guia-abierta') || !shouldStartOnboarding(useStore.getState().data)) return
      sessionStorage.setItem('guia-abierta', '1')
      navigate('bienvenida')
    }
    const t = setTimeout(check, cloudEnabled ? 2500 : 300)
    return () => clearTimeout(t)
  }, [auth])

  if (auth === 'checking')
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-50">
        <Loader2 className="animate-spin text-brand-700" size={36} />
      </div>
    )
  if (auth === 'login') return <Login />
  if (route === 'bienvenida')
    return (
      <>
        <Bienvenida />
        <ModalHost />
        <Toasts />
      </>
    )

  const page = (() => {
    switch (route) {
      case 'medeben':
        return <MeDeben />
      case 'gastos':
        return <Recurrentes key="gasto" kind="gasto" />
      case 'ingresos':
        return <Recurrentes key="ingreso" kind="ingreso" />
      case 'proyeccion':
        return <Proyeccion />
      case 'cuentas':
        return <Cuentas />
      case 'movimientos':
        return <Movimientos key={param} accountParam={param} />
      case 'clientes':
        return <Clientes clientId={param} />
      case 'reportes':
        return <Reportes />
      case 'facturacion':
        return <Facturacion />
      case 'config':
        return <Config />
      case 'importar':
        return <Importar />
      case 'ayuda':
        return <Ayuda />
      default:
        return <Inicio />
    }
  })()

  return (
    <>
      <Layout route={route} cloud={cloudEnabled ? cloud : 'local'}>
        {page}
      </Layout>
      <ModalHost />
      <Toasts />
    </>
  )
}

const Login = () => {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  return (
    <div className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-brand-700 to-brand-900 p-4">
      <form
        className="w-full max-w-sm rounded-3xl bg-white p-7 shadow-2xl"
        onSubmit={async (e) => {
          e.preventDefault()
          setLoading(true)
          setError('')
          try {
            await signIn(email)
          } catch (err) {
            setError((err as Error).message)
          } finally {
            setLoading(false)
          }
        }}
      >
        <div className="mb-5">
          <Brand name="Guillén García" sub="Finanzas del estudio" size="lg" />
        </div>
        <p className="mb-6 text-center text-slate-500">Ingresá con tu email</p>
        <div className="space-y-4">
          <Field label="Email">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="tu@email.com" required autoFocus />
          </Field>
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading ? <Loader2 className="animate-spin" size={20} /> : 'Ingresar'}
          </Button>
          <p className="text-center text-xs text-slate-400">Solo pueden entrar las personas autorizadas del estudio.</p>
        </div>
      </form>
    </div>
  )
}
