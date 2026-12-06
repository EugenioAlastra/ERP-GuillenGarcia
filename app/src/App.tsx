import { useEffect, useState } from 'react'
import { Loader2, Lock } from 'lucide-react'
import { Layout } from './components/Layout'
import { ModalHost } from './components/forms'
import { Button, Field, Input, Toasts } from './components/ui'
import { useRoute } from './router'
import { useStore } from './store'
import { cloudEnabled, getSession, loadCloud, saveCloud, signIn, supabase } from './lib/cloud'
import { fetchUsdRates } from './lib/dolar'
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

  // Sesión en la nube
  useEffect(() => {
    if (!cloudEnabled) return
    getSession().then((s) => setAuth(s ? 'ready' : 'login'))
    const sub = supabase!.auth.onAuthStateChange((_e, s) => setAuth(s ? 'ready' : 'login'))
    return () => sub.data.subscription.unsubscribe()
  }, [])

  // Sincronización
  useEffect(() => {
    if (!cloudEnabled || auth !== 'ready') return
    let timer: ReturnType<typeof setTimeout> | undefined
    let unsub = () => {}
    ;(async () => {
      try {
        const remote = await loadCloud()
        const local = useStore.getState().data
        if (remote && (local.isDemo || remote.data.updatedAt > local.updatedAt)) useStore.getState().replaceAll(remote.data)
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

  if (auth === 'checking')
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-50">
        <Loader2 className="animate-spin text-teal-700" size={36} />
      </div>
    )
  if (auth === 'login') return <Login />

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
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  return (
    <div className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-teal-700 to-teal-900 p-4">
      <form
        className="w-full max-w-sm rounded-3xl bg-white p-7 shadow-2xl"
        onSubmit={async (e) => {
          e.preventDefault()
          setLoading(true)
          setError('')
          try {
            await signIn(email, password)
          } catch (err) {
            setError((err as Error).message)
          } finally {
            setLoading(false)
          }
        }}
      >
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-700 text-white">
          <Lock size={26} />
        </span>
        <h1 className="text-2xl font-bold text-slate-900">Finanzas del Estudio</h1>
        <p className="mb-6 text-slate-500">Ingresá para ver tus números</p>
        <div className="space-y-4">
          <Field label="Email">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </Field>
          <Field label="Contraseña">
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </Field>
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading ? <Loader2 className="animate-spin" size={20} /> : 'Ingresar'}
          </Button>
        </div>
      </form>
    </div>
  )
}
