import type { Bindings } from "./api"
import { adminOrders } from "./orders.ts"
import { readSettings, saveSetting } from "./settings.ts"
import { backup } from "./backup.ts"
import { catalogAdmin } from "./catalog.ts"
const DAYS = 7
// Respaldo para todos los visitantes juntos. Un número bajo permitiría a cualquiera dejar fuera al dueño;
// el límite por visitante está en scripts/server.mjs.
const MAX_FAILURES = 200
const reply = (value: unknown, status = 200, cookie?: string) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "no-store", ...(cookie ? { "Set-Cookie": cookie } : {}) },
  })
const problem = (status: number) => reply({ error: status }, status)
const bytes = (text: string) => new TextEncoder().encode(text)
const hex = (data: ArrayBuffer | Uint8Array<ArrayBuffer>) =>
  Array.from(new Uint8Array(data), (n) => n.toString(16).padStart(2, "0")).join("")
const hmacKey = (secret: Uint8Array<ArrayBuffer>) =>
  crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"])
/** Compara sin revelar por el tiempo de respuesta cuánto coincide. */
async function same(given: string, expected: string) {
  const key = await hmacKey(crypto.getRandomValues(new Uint8Array(32)))
  return crypto.subtle.verify(
    "HMAC",
    key,
    await crypto.subtle.sign("HMAC", key, bytes(expected)),
    bytes(given),
  )
}
/** La huella depende del correo y la contraseña: al cambiarlos, las sesiones anteriores dejan de valer. */
const hashOf = async (token: string, mail: string, password: string) =>
  hex(await crypto.subtle.sign("HMAC", await hmacKey(bytes(password)), bytes(mail + "\n" + token)))
const normalize = (mail: string) => mail.trim().toLowerCase()

/** Dice qué falta para que la administración funcione, sin exponer el error original. */
const unready = (reason: "base" | "acceso" | "tablas" | "conexion") => reply({ error: 503, reason }, 503)
export async function admin(request: Request, env: Bindings, url: URL) {
  try {
    return await handle(request, env, url)
  } catch (error) {
    if (error instanceof SyntaxError) throw error
    console.error("Administración sin base de datos:", error)
    // 42P01: PostgreSQL no encuentra la tabla.
    return unready((error as { code?: string }).code === "42P01" ? "tablas" : "conexion")
  }
}
async function handle(request: Request, env: Bindings, url: URL) {
  const path = url.pathname.replace(/\/$/, "")
  const { method } = request
  const mail = normalize(env.ADMIN_EMAIL ?? "")
  // Al pegar la contraseña en el servidor o en el formulario es fácil sumar un espacio o un salto de línea.
  const password = (env.ADMIN_PASSWORD ?? "").trim()
  if (!env.DB) return unready("base")
  if (!mail || password.length < 12) return unready("acceso")
  const cookie = (value: string, age: number) =>
    `admin=${value}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${age}` +
    (url.protocol === "https:" ? "; Secure" : "")
  const token = /(?:^|;\s*)admin=([a-f0-9]{64})(?:;|$)/.exec(request.headers.get("cookie") ?? "")?.[1]

  const signedIn = async () =>
    !!token &&
    !!(await env.DB.prepare(
      "select 1 as ok from admin_sessions where token_hash = ? and expires_at > now()",
    )
      .bind(await hashOf(token, mail, password))
      .first())

  if (path !== "/api/admin/login" && path !== "/api/admin/logout") {
    if (path === "/api/admin" && method !== "GET") return problem(405)
    if (!token) {
      // Avisa antes de pedir la contraseña si la base no está lista.
      await env.DB.prepare("select 1 from admin_sessions limit 1").bind().first()
      return problem(401)
    }
    if (!(await signedIn())) return problem(401)
    if (path === "/api/admin/orders" || path.startsWith("/api/admin/orders/"))
      return adminOrders(request, env, url)
    if (path === "/api/admin/settings") {
      if (method === "GET") return reply(await readSettings(env.DB))
      if (method !== "POST") return problem(405)
      if (request.headers.get("origin") !== url.origin) return problem(403)
      if (!request.headers.get("content-type")?.startsWith("application/json")) return problem(415)
      const body = await request.text()
      if (body.length > 8000) return problem(413)
      const change = JSON.parse(body) as { section?: unknown; value?: unknown } | null
      const errors = await saveSetting(env.DB, change?.section, change?.value)
      return errors ? reply({ errors }, 422) : reply(await readSettings(env.DB))
    }
    if (path === "/api/admin/backup" || path.startsWith("/api/admin/backup/"))
      return backup(request, env, url)
    if (path !== "/api/admin") return catalogAdmin(request, env, url)
    return reply(
      await env.DB.prepare(
        "select (select count(*)::int from products) as products, (select count(*)::int from orders) as orders",
      )
        .bind()
        .first(),
    )
  }

  if (method !== "POST") return problem(405)
  if (request.headers.get("origin") !== url.origin) return problem(403)
  if (path === "/api/admin/logout") {
    if (token)
      await env.DB.prepare("delete from admin_sessions where token_hash = ?")
        .bind(await hashOf(token, mail, password))
        .run()
    return reply({}, 200, cookie("", 0))
  }

  if (!request.headers.get("content-type")?.startsWith("application/json")) return problem(415)
  const body = await request.text()
  if (body.length > 2000) return problem(413)
  const given = JSON.parse(body) as { email?: unknown; password?: unknown } | null
  if (typeof given?.email !== "string" || typeof given.password !== "string") return problem(400)
  const failures = await env.DB.prepare(
    "select count(*)::int as count from login_failures where failed_at > now() - interval '15 minutes'",
  )
    .bind()
    .first<{ count: number }>()
  if (failures!.count >= MAX_FAILURES) return problem(429)
  const valid = await same(normalize(given.email) + "\n" + given.password.trim(), mail + "\n" + password)
  if (!valid) {
    await env.DB.prepare("insert into login_failures default values").bind().run()
    await env.DB.prepare("delete from login_failures where failed_at < now() - interval '1 day'")
      .bind()
      .run()
    return problem(401)
  }
  const fresh = hex(crypto.getRandomValues(new Uint8Array(32)))
  await env.DB.prepare("delete from admin_sessions where expires_at < now()").bind().run()
  await env.DB.prepare(
    `insert into admin_sessions (token_hash, expires_at) values (?, now() + interval '${DAYS} days')`,
  )
    .bind(await hashOf(fresh, mail, password))
    .run()
  return reply({}, 200, cookie(fresh, DAYS * 86400))
}
