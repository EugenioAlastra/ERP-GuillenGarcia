// Sincronización con la nube (Supabase) + copia de seguridad diaria automática.
// Si no hay credenciales configuradas, la app funciona en modo local (navegador).
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js'
import type { AppData } from './types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const cloudEnabled = Boolean(url && key)
export const supabase: SupabaseClient | null = cloudEnabled ? createClient(url!, key!) : null

export const getSession = async (): Promise<Session | null> => {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session
}

export const signIn = async (email: string, password: string) => {
  if (!supabase) throw new Error('Nube no configurada')
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Email o contraseña incorrectos' : error.message)
}

export const signUp = async (email: string, password: string) => {
  if (!supabase) throw new Error('Nube no configurada')
  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) throw new Error(error.message.includes('already') ? 'Ese email ya tiene cuenta: ingresá con tu contraseña' : error.message.includes('Password') ? 'La contraseña debe tener al menos 6 caracteres' : error.message)
  return { needsConfirmation: !data.session }
}

export const signOut = async () => {
  await supabase?.auth.signOut()
}

export const loadCloud = async (): Promise<{ data: AppData; updated_at: string } | null> => {
  if (!supabase) return null
  const { data, error } = await supabase.from('erp_state').select('data, updated_at').maybeSingle()
  if (error) throw error
  return data as { data: AppData; updated_at: string } | null
}

let lastBackupDay = ''

export const saveCloud = async (state: AppData) => {
  if (!supabase) return
  const session = await getSession()
  if (!session) return
  const user_id = session.user.id
  const { error } = await supabase
    .from('erp_state')
    .upsert({ user_id, data: state, updated_at: new Date().toISOString() })
  if (error) throw error
  // Copia de seguridad: una por día
  const day = new Date().toISOString().slice(0, 10)
  if (lastBackupDay !== day) {
    const { count } = await supabase
      .from('erp_backups')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', `${day}T00:00:00Z`)
    if (!count) await supabase.from('erp_backups').insert({ user_id, data: state })
    lastBackupDay = day
  }
}

export const listBackups = async () => {
  if (!supabase) return []
  const { data } = await supabase
    .from('erp_backups')
    .select('id, created_at')
    .order('created_at', { ascending: false })
    .limit(60)
  return (data ?? []) as { id: number; created_at: string }[]
}

export const getBackup = async (id: number) => {
  if (!supabase) return null
  const { data } = await supabase.from('erp_backups').select('data').eq('id', id).single()
  return (data?.data ?? null) as AppData | null
}
