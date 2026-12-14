// API de la nube del ERP. Un solo espacio de datos del estudio, compartido por las
// personas autorizadas: lo que cambia una lo ven las demás.
// Todo se guarda en Netlify Blobs (incluido en el plan gratuito del sitio).
import { getStore } from '@netlify/blobs'
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

type Token = { sub: string; email: string; exp: number }

// Emails autorizados. En el código solo va la huella (SHA-256) de cada email, nunca el email:
// el repositorio es público. Para cambiar la lista: variable ALLOWED_EMAILS en Netlify
// (emails separados por coma), que reemplaza a esta.
const ALLOWED_HASHES = [
  '048b70f2ab73c8515cc9b1d8efe4f2852dc1ede3bc801021b829206e4231baed', // dueña
  'cf7451bd60d5fce14457339b8cfb48f0cc7e54a0eafce418faf6ada824799ec4',
  '599c130610d61ba3178fabab77c6335d0bdc501014b75860279940fa19924bc1',
]

const SPACE = 'estudio' // los datos compartidos
const MAX_BACKUPS = 60
const TOKEN_DAYS = 180
const MAX_BODY = 5_000_000
const MAX_FAILS_PER_HOUR = 15

const keys = () => getStore({ name: 'erp-users', consistency: 'strong' })
const states = () => getStore({ name: 'erp-state', consistency: 'strong' })
const backups = () => getStore({ name: 'erp-backups', consistency: 'strong' })
const limits = () => getStore({ name: 'erp-limits', consistency: 'strong' })

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })
const fail = (message: string, status: number) => json({ error: message }, status)

const sha = (s: string) => createHash('sha256').update(s).digest('hex')
const b64url = (b: Buffer | string) => Buffer.from(b).toString('base64url')
const cleanEmail = (e: unknown) => String(e ?? '').trim().toLowerCase()

const allowed = (email: string) => {
  const env = process.env.ALLOWED_EMAILS
  const hashes = env ? env.split(',').map((e) => sha(cleanEmail(e))).filter(Boolean) : ALLOWED_HASHES
  return hashes.includes(sha(email))
}

// Clave para firmar las sesiones: se crea sola la primera vez y queda guardada en el sitio.
let secretCache: string | null = null
const secret = async () => {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET
  if (secretCache) return secretCache
  const store = keys()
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
    // Si sacan un email de la lista, pierde el acceso aunque tenga la sesión abierta
    return t.exp > Date.now() && allowed(t.email) ? t : null
  } catch {
    return null
  }
}

const readBody = async (req: Request) => {
  const text = await req.text()
  if (text.length > MAX_BODY) throw new Error('too-big')
  return JSON.parse(text || '{}')
}

// Límite de intentos fallidos por conexión, para que no se puedan probar emails al azar
const ipKey = (req: Request, ip?: string) => `${sha(ip ?? req.headers.get('x-nf-client-connection-ip') ?? 'x').slice(0, 24)}-${new Date().toISOString().slice(0, 13)}`
const tooManyFails = async (key: string) => Number((await limits().get(key)) ?? 0) >= MAX_FAILS_PER_HOUR
const addFail = async (key: string) => limits().set(key, String(Number((await limits().get(key)) ?? 0) + 1))

const login = async (req: Request, ip?: string) => {
  const key = ipKey(req, ip)
  if (await tooManyFails(key)) return fail('Demasiados intentos. Probá de nuevo en una hora.', 429)
  const email = cleanEmail((await readBody(req)).email)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Escribí un email válido', 400)
  if (!allowed(email)) {
    await addFail(key)
    return fail('Este email no tiene acceso a la app. Pedile acceso a la dueña del estudio.', 403)
  }
  return json({ token: await sign({ sub: SPACE, email, exp: Date.now() + TOKEN_DAYS * 86400_000 }), email })
}

// Si todavía no hay datos compartidos, se toman los que alguien ya había cargado con su
// cuenta anterior (el más reciente que no sea el ejemplo).
const adoptPrevious = async () => {
  const { blobs } = await states().list()
  let best: { data: { isDemo?: boolean }; updatedAt: string } | null = null
  for (const b of blobs) {
    if (b.key === SPACE) continue
    const s = (await states().get(b.key, { type: 'json' })) as typeof best
    if (s?.data && !s.data.isDemo && (!best || s.updatedAt > best.updatedAt)) best = s
  }
  if (best) await states().setJSON(SPACE, { data: best.data, updatedAt: new Date().toISOString() }, { onlyIfNew: true })
}

const readState = async () => {
  let r = await states().getWithMetadata(SPACE, { type: 'json' })
  if (!r) {
    await adoptPrevious()
    r = await states().getWithMetadata(SPACE, { type: 'json' })
  }
  return r ? { data: (r.data as { data: unknown }).data, version: r.etag } : null
}

const saveState = async (req: Request) => {
  const body = await readBody(req)
  if (!body.data || typeof body.data !== 'object') return fail('Datos inválidos', 400)
  const updatedAt = new Date().toISOString()
  const value = { data: body.data, updatedAt }
  // Solo se guarda si nadie más cambió los datos desde la versión que tiene este dispositivo
  const r = body.base ? await states().setJSON(SPACE, value, { onlyIfMatch: String(body.base) }) : await states().setJSON(SPACE, value, { onlyIfNew: true })
  if (!r.modified) return json({ conflict: true, current: await readState() }, 409)
  // Copia de seguridad: una por día (la primera del día), se guardan las últimas 60
  const day = updatedAt.slice(0, 10)
  const b = backups()
  const w = await b.setJSON(`${SPACE}/${day}`, { data: body.data, createdAt: updatedAt }, { onlyIfNew: true })
  if (w.modified) {
    const { blobs } = await b.list({ prefix: `${SPACE}/` })
    const old = blobs.map((x) => x.key).sort().slice(0, Math.max(0, blobs.length - MAX_BACKUPS))
    await Promise.all(old.map((k) => b.delete(k)))
  }
  return json({ version: r.etag })
}

export default async (req: Request, context?: { ip?: string }) => {
  const url = new URL(req.url)
  const path = url.pathname.replace(/^\/api\/?/, '').replace(/\/$/, '')
  try {
    if (req.method === 'POST' && path === 'login') return await login(req, context?.ip)

    const t = await verify(req)
    if (!t) return fail('Sesión vencida', 401)

    if (req.method === 'GET' && path === 'me') return json({ id: t.sub, email: t.email })
    if (req.method === 'GET' && path === 'state') {
      const since = url.searchParams.get('since')
      if (since) {
        const meta = await states().getMetadata(SPACE)
        if (meta?.etag === since) return json({ unchanged: true })
      }
      return json(await readState())
    }
    if (req.method === 'PUT' && path === 'state') return await saveState(req)
    if (req.method === 'GET' && path === 'backups') {
      const { blobs } = await backups().list({ prefix: `${SPACE}/` })
      const list = blobs.map((x) => x.key.slice(SPACE.length + 1)).sort().reverse()
      return json(list.map((day) => ({ id: day, created_at: `${day}T12:00:00` })))
    }
    const m = path.match(/^backups\/(\d{4}-\d{2}-\d{2})$/)
    if (req.method === 'GET' && m) {
      const b = (await backups().get(`${SPACE}/${m[1]}`, { type: 'json' })) as { data: unknown } | null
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
