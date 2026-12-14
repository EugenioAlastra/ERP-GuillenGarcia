// Avisos en el dispositivo (celular o computadora).
// Se muestran al abrir la app y cada 30 minutos mientras está abierta.
import type { AppData } from './types'
import { alerts } from './engine'
import { money, today } from './utils'

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window

export const permission = () => (notificationsSupported() ? Notification.permission : 'denied')

export const requestPermission = async () => {
  if (!notificationsSupported()) return 'denied' as NotificationPermission
  return Notification.requestPermission()
}

const show = async (title: string, body: string, url: string, tag: string) => {
  const reg = await navigator.serviceWorker?.getRegistration()
  const opts = { body, tag, icon: '/icon-192.png', badge: '/icon-192.png', data: { url } }
  if (reg) await reg.showNotification(title, opts)
  else new Notification(title, opts)
}

export const testNotification = () => show('Avisos activados ✅', 'Así te van a llegar los avisos de vencimientos y cobros.', '/#/inicio', 'test')

/** Avisa solo lo nuevo de cada día (no repite lo ya avisado) */
export const notifyAlerts = async (data: AppData) => {
  if (!data.settings.notifyDevice || permission() !== 'granted') return
  const key = `avisos-${today()}`
  const done = new Set<string>(JSON.parse(localStorage.getItem(key) ?? '[]'))
  const fresh = alerts(data).filter((a) => a.level !== 'proximo' && !done.has(a.id))
  if (!fresh.length) return
  const urgent = fresh.filter((a) => a.level === 'urgente').length
  const title = urgent ? `🔴 ${urgent} ${urgent === 1 ? 'cosa urgente' : 'cosas urgentes'} para atender` : `🟡 ${fresh.length} ${fresh.length === 1 ? 'aviso' : 'avisos'} para hoy`
  const body = fresh
    .slice(0, 4)
    .map((a) => `• ${a.title}: ${money(a.amount, a.currency)}`)
    .join('\n') + (fresh.length > 4 ? `\n…y ${fresh.length - 4} más` : '')
  await show(title, body, '/#/inicio', `avisos-${today()}`)
  fresh.forEach((a) => done.add(a.id))
  localStorage.setItem(key, JSON.stringify([...done]))
}
