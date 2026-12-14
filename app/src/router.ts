import { useEffect, useState } from 'react'

export type Route =
  | 'inicio'
  | 'cuentas'
  | 'movimientos'
  | 'ingresos'
  | 'gastos'
  | 'medeben'
  | 'proyeccion'
  | 'clientes'
  | 'reportes'
  | 'facturacion'
  | 'config'
  | 'importar'
  | 'bienvenida'
  | 'ayuda'

const read = (): { route: Route; param?: string } => {
  const [r, param] = window.location.hash.replace(/^#\/?/, '').split('/')
  return { route: ((r || 'inicio') as Route), param }
}

export const navigate = (route: Route, param?: string) => {
  window.location.hash = `/${route}${param ? `/${param}` : ''}`
  window.scrollTo({ top: 0 })
}

export const useRoute = () => {
  const [state, setState] = useState(read)
  useEffect(() => {
    const h = () => setState(read())
    window.addEventListener('hashchange', h)
    return () => window.removeEventListener('hashchange', h)
  }, [])
  return state
}
