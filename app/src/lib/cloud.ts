// Sincronización con la nube (Netlify: funciones + Blobs) y copia de seguridad diaria automática.
// Se activa en el sitio publicado (VITE_CLOUD=netlify en netlify.toml). Si no, la app funciona en modo local.
import type { AppData } from './types'

export const cloudEnabled = import.meta.env.VITE_CLOUD === 'netlify'

export type Session = { id: string; email: string }

const TOKEN_KEY = 'erp-token'
const listeners = new Set<(s: Session | null) => void>()
const emit = (s: Session | null) => listeners.forEach((l) => l(s))

export const onAuthChange = (cb: (s: Session | null) => void) => {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

const api = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const token = localStorage.getItem(TOKEN_KEY)
  const res = await fetch(`/api/${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...init.headers },
  })
  const body = await res.json().catch(() => ({}))
  if (res.status === 401 && token && !path.startsWith('login')) {
    localStorage.removeItem(TOKEN_KEY)
    emit(null)
  }
  if (!res.ok) throw new Error(body?.error ?? 'No se pudo conectar con la nube')
  return body as T
}

export const getSession = async (): Promise<Session | null> => {
  if (!cloudEnabled || !localStorage.getItem(TOKEN_KEY)) return null
  try {
    return await api<Session>('me')
  } catch {
    return null
  }
}

const start = async (path: 'login' | 'signup', email: string, password: string) => {
  const r = await api<{ token: string }>(path, { method: 'POST', body: JSON.stringify({ email, password }) })
  localStorage.setItem(TOKEN_KEY, r.token)
  emit(await getSession())
}

export const signIn = (email: string, password: string) => start('login', email, password)

export const signUp = async (email: string, password: string) => {
  await start('signup', email, password)
  return { needsConfirmation: false }
}

export const signOut = async () => {
  localStorage.removeItem(TOKEN_KEY)
  emit(null)
}

export const loadCloud = async (): Promise<{ data: AppData; updatedAt: string } | null> => {
  if (!cloudEnabled) return null
  return api<{ data: AppData; updatedAt: string } | null>('state')
}

export const saveCloud = async (state: AppData) => {
  if (!cloudEnabled || !localStorage.getItem(TOKEN_KEY)) return
  await api('state', { method: 'PUT', body: JSON.stringify({ data: state }) })
}

export const listBackups = async () => {
  if (!cloudEnabled) return []
  return api<{ id: string; created_at: string }[]>('backups').catch(() => [])
}

export const getBackup = async (id: string) => {
  if (!cloudEnabled) return null
  return api<AppData>(`backups/${id}`).catch(() => null)
}
