// API de la nube del ERP: cuentas, datos de cada cuenta y copias de seguridad diarias.
// Todo se guarda en Netlify Blobs (incluido en el plan gratuito del sitio).
import { getStore } from '@netlify/blobs'
import { createHash, createHmac, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'

type User = { id: string; email: string; salt: string; hash: string; fails: number; lockUntil: number; createdAt: string }
type Token = { sub: string; email: string; exp: number }

const MAX_BACKUPS = 60
const TOKEN_DAYS = 30
const MAX_BODY = 5_000_000

const users = () => getStore({ name: 'erp-users', consistency: 'strong' })
const states = () => getStore({ name: 'erp-state', consistency: 'strong' })
const backups = () => getStore({ name: 'erp-backups', consistency: 'strong' })

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })
const fail = (message: string, status: number) => json({ error: message }, status)

const b64url = (b: Buffer | string) => Buffer.from(b).toString('base64url')
const emailKey = (email: string) => createHash('sha256').update(email).digest('hex')
const hashPassword = (password: string, salt: string) =>
  new Promise<string>((ok, ko) => scrypt(password, salt, 64, (err, key) => (err ? ko(err) : ok(key.toString('hex')))))

// Clave para firmar las sesiones: se crea sola la primera vez y queda guardada en el sitio.
let secretCache: string | null = null
const secret = async () => {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET
  if (secretCache) return secretCache
  const store = users()
  let s = await store.get('_secret')
  if (!s) {
    await store.set('_secret', randomBytes(48).toString('hex'), { onlyIfNew: true })
    s = await store.get('_secret')
  }
  secretCache = s!
  return secretCache
}

const sign = async (t: Token) => {
  const payload = b64url(JSON.stringify(t))
  return `${payload}.${b64url(createHmac('sha256', await secret()).update(payload).digest())}`
}
const verify = async (req: Request): Promise<Token | null> => {
  const raw = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  const [payload, sig] = raw.split('.')
  if (!payload || !sig) return null
  const expected = createHmac('sha256', await secret()).update(payload).digest()
  const got = Buffer.from(sig, 'base64url')
  if (got.length !== expected.length || !timingSafeEqual(got, expected)) return null
  try {
    const t = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Token
    return t.exp > Date.now() ? t : null
  } catch {
    return null
  }
}

const readBody = async (req: Request) => {
  const text = await req.text()
  if (text.length > MAX_BODY) throw new Error('too-big')
  return JSON.parse(text || '{}')
}

const credentials = (body: { email?: unknown; password?: unknown }) => {
  const email = String(body.email ?? '').trim().toLowerCase()
  const password = String(body.password ?? '')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Escribí un email válido' }
  if (password.length < 6) return { error: 'La contraseña debe tener al menos 6 caracteres' }
  return { email, password }
}

const session = async (u: User) => ({ token: await sign({ sub: u.id, email: u.email, exp: Date.now() + TOKEN_DAYS * 86400_000 }), email: u.email })

const signup = async (req: Request) => {
  const c = credentials(await readBody(req))
  if ('error' in c) return fail(c.error!, 400)
  const salt = randomBytes(16).toString('hex')
  const user: User = { id: randomUUID(), email: c.email, salt, hash: await hashPassword(c.password, salt), fails: 0, lockUntil: 0, createdAt: new Date().toISOString() }
  const r = await users().setJSON(emailKey(c.email), user, { onlyIfNew: true })
  if (!r.modified) return fail('Ese email ya tiene cuenta: ingresá con tu contraseña', 409)
  return json(await session(user))
}

const login = async (req: Request) => {
  const c = credentials(await readBody(req))
  if ('error' in c) return fail('Email o contraseña incorrectos', 401)
  const store = users()
  const key = emailKey(c.email)
  const user = (await store.get(key, { type: 'json' })) as User | null
  if (!user) return fail('Email o contraseña incorrectos', 401)
  if (user.lockUntil > Date.now()) return fail('Demasiados intentos. Probá de nuevo en unos minutos.', 429)
  const hash = await hashPassword(c.password, user.salt)
  if (!timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(user.hash, 'hex'))) {
    user.fails = (user.fails ?? 0) + 1
    if (user.fails >= 8) {
      user.fails = 0
      user.lockUntil = Date.now() + 15 * 60_000
    }
    await store.setJSON(key, user)
    return fail('Email o contraseña incorrectos', 401)
  }
  if (user.fails || user.lockUntil) {
    user.fails = 0
    user.lockUntil = 0
    await store.setJSON(key, user)
  }
  return json(await session(user))
}

const saveState = async (req: Request, uid: string) => {
  const body = await readBody(req)
  if (!body.data || typeof body.data !== 'object') return fail('Datos inválidos', 400)
  const updatedAt = new Date().toISOString()
  await states().setJSON(uid, { data: body.data, updatedAt })
  // Copia de seguridad: una por día (la primera del día), se guardan las últimas 60
  const day = updatedAt.slice(0, 10)
  const b = backups()
  const r = await b.setJSON(`${uid}/${day}`, { data: body.data, createdAt: updatedAt }, { onlyIfNew: true })
  if (r.modified) {
    const { blobs } = await b.list({ prefix: `${uid}/` })
    const old = blobs.map((x) => x.key).sort().slice(0, Math.max(0, blobs.length - MAX_BACKUPS))
    await Promise.all(old.map((k) => b.delete(k)))
  }
  return json({ updatedAt })
}

export default async (req: Request) => {
  const path = new URL(req.url).pathname.replace(/^\/api\/?/, '').replace(/\/$/, '')
  try {
    if (req.method === 'POST' && path === 'signup') return await signup(req)
    if (req.method === 'POST' && path === 'login') return await login(req)

    const t = await verify(req)
    if (!t) return fail('Sesión vencida', 401)

    if (req.method === 'GET' && path === 'me') return json({ id: t.sub, email: t.email })
    if (req.method === 'GET' && path === 'state') return json(await states().get(t.sub, { type: 'json' }))
    if (req.method === 'PUT' && path === 'state') return await saveState(req, t.sub)
    if (req.method === 'GET' && path === 'backups') {
      const { blobs } = await backups().list({ prefix: `${t.sub}/` })
      const list = blobs.map((x) => x.key.slice(t.sub.length + 1)).sort().reverse()
      return json(list.map((day) => ({ id: day, created_at: `${day}T12:00:00` })))
    }
    const m = path.match(/^backups\/(\d{4}-\d{2}-\d{2})$/)
    if (req.method === 'GET' && m) {
      const b = (await backups().get(`${t.sub}/${m[1]}`, { type: 'json' })) as { data: unknown } | null
      return b ? json(b.data) : fail('No existe esa copia', 404)
    }
    return fail('No encontrado', 404)
  } catch (e) {
    if ((e as Error).message === 'too-big') return fail('Los datos son demasiado grandes', 413)
    if (e instanceof SyntaxError) return fail('Pedido inválido', 400)
    console.error(e)
    return fail('Error del servidor', 500)
  }
}

export const config = { path: '/api/*' }
