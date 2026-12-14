// Nube del ERP (Netlify: funciones + Blobs): acceso por email autorizado, datos compartidos
// por todo el estudio y copia de seguridad diaria. Se activa en el sitio publicado
// (VITE_CLOUD=netlify en netlify.toml); si no, la app funciona en modo local.
import type { AppData } from './types'

export const cloudEnabled = import.meta.env.VITE_CLOUD === 'netlify'

export type Session = { id: string; email: string }
export type Remote = { data: AppData; version: string }

const TOKEN_KEY = 'erp-token'
const listeners = new Set<(s: Session | null) => void>()
const emit = (s: Session | null) => listeners.forEach((l) => l(s))

export const onAuthChange = (cb: (s: Session | null) => void) => {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

export class ConflictError extends Error {
  current: Remote | null
  constructor(current: Remote | null) {
    super('conflict')
    this.current = current
  }
}

const api = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const token = localStorage.getItem(TOKEN_KEY)
  const res = await fetch(`/api/${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...init.headers },
  })
  const body = await res.json().catch(() => ({}))
  if (res.status === 401 && token) {
    localStorage.removeItem(TOKEN_KEY)
    emit(null)
  }
  if (res.status === 409 && body?.conflict) throw new ConflictError(body.current ?? null)
  if (!res.ok) throw new Error(body?.error ?? 'No se pudo conectar con la nube')
  return body as T
}

export const currentEmail = () => {
  try {
    const t = localStorage.getItem(TOKEN_KEY)
    return t ? (JSON.parse(atob(t.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))).email as string) : ''
  } catch {
    return ''
  }
}

export const getSession = async (): Promise<Session | null> => {
  if (!cloudEnabled || !localStorage.getItem(TOKEN_KEY)) return null
  try {
    return await api<Session>('me')
  } catch {
    return null
  }
}

export const signIn = async (email: string) => {
  const r = await api<{ token: string }>('login', { method: 'POST', body: JSON.stringify({ email }) })
  localStorage.setItem(TOKEN_KEY, r.token)
  emit(await getSession())
}

export const signOut = async () => {
  localStorage.removeItem(TOKEN_KEY)
  emit(null)
}

/** Datos compartidos. Con `since`, devuelve 'unchanged' si nadie cambió nada. */
export const loadCloud = async (since?: string): Promise<Remote | null | 'unchanged'> => {
  const r = await api<Remote | null | { unchanged: true }>(`state${since ? `?since=${encodeURIComponent(since)}` : ''}`)
  if (r && 'unchanged' in r) return 'unchanged'
  return r
}

/** Guarda sobre la versión `base`. Si otro guardó antes, lanza ConflictError con lo actual. */
export const saveCloud = async (data: AppData, base: string | null) => {
  const r = await api<{ version: string }>('state', { method: 'PUT', body: JSON.stringify({ data, base }) })
  return r.version
}

export const listBackups = async () => {
  if (!cloudEnabled) return []
  return api<{ id: string; created_at: string }[]>('backups').catch(() => [])
}

export const getBackup = async (id: string) => {
  if (!cloudEnabled) return null
  return api<AppData>(`backups/${id}`).catch(() => null)
}
