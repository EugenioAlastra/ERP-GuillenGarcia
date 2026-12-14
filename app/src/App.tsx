import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Brand } from './components/Logo'
import { Layout } from './components/Layout'
import { ModalHost } from './components/forms'
import { Button, Field, Input, Toasts } from './components/ui'
import { navigate, useRoute } from './router'
import { upgrade, useStore } from './store'
import { cloudEnabled, getSession, loadCloud, onAuthChange, saveCloud, signIn, signUp } from './lib/cloud'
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

  // Sincronización
  useEffect(() => {
    if (!cloudEnabled || auth !== 'ready') return
    let timer: ReturnType<typeof setTimeout> | undefined
    let unsub = () => {}
    ;(async () => {
      try {
        // Si en este dispositivo había datos de otra cuenta, no se mezclan
        const uid = (await getSession())?.id ?? ''
        // (si nunca hubo una cuenta acá, lo cargado en este navegador se sube a la cuenta nueva)
        const prevUser = localStorage.getItem('erp-user')
        if (prevUser && prevUser !== uid) useStore.getState().loadDemo()
        localStorage.setItem('erp-user', uid)
        const remote = await loadCloud()
        const local = useStore.getState().data
        if (remote && (local.isDemo || remote.data.updatedAt > local.updatedAt)) useStore.getState().replaceAll(upgrade(remote.data))
        else await saveCloud(local)
        setCloud('ok')
      } catch {
        setCloud('error')
      }
      unsub = useStore.subscribe((s, prev) => {
        if (s.data === prev.data) return
        setCloud('saving')
        clearTimeout(timer)
        timer = setTimeout(() => {
          saveCloud(useStore.getState().data)
            .then(() => setCloud('ok'))
            .catch(() => setCloud('error'))
        }, 1200)
      })
    })()
    return () => {
      clearTimeout(timer)
      unsub()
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
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [loading, setLoading] = useState(false)
  return (
    <div className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-brand-700 to-brand-900 p-4">
      <form
        className="w-full max-w-sm rounded-3xl bg-white p-7 shadow-2xl"
        onSubmit={async (e) => {
          e.preventDefault()
          setLoading(true)
          setError('')
          setInfo('')
          try {
            if (mode === 'login') await signIn(email, password)
            else {
              const r = await signUp(email, password)
              if (r.needsConfirmation) setInfo('¡Cuenta creada! Te mandamos un email para confirmarla. Después ingresá acá.')
            }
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
        <p className="mb-6 text-center text-slate-500">{mode === 'login' ? 'Ingresá para ver tus números' : 'Creá tu cuenta con cualquier email'}</p>
        <div className="space-y-4">
          <Field label="Email">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </Field>
          <Field label="Contraseña" hint={mode === 'signup' ? 'Mínimo 6 caracteres' : undefined}>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={6} required />
          </Field>
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
          {info && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">{info}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading ? <Loader2 className="animate-spin" size={20} /> : mode === 'login' ? 'Ingresar' : 'Crear cuenta'}
          </Button>
          <button
            type="button"
            className="w-full text-center text-sm font-semibold text-brand-700"
            onClick={() => {
              setMode(mode === 'login' ? 'signup' : 'login')
              setError('')
              setInfo('')
            }}
          >
            {mode === 'login' ? '¿Primera vez? Creá tu cuenta' : 'Ya tengo cuenta: ingresar'}
          </button>
        </div>
      </form>
    </div>
  )
}
