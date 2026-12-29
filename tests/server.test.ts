// @vitest-environment node
import { createServer, request, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { afterEach, expect, it, vi } from "vitest"
import { database, limiter, listener, visitorOf } from "@/scripts/server.mjs"
import { api, type Bindings } from "@/worker/api"
import { demo } from "./demo"
let server: Server
const start = async (handle: unknown, options: object = {}) => {
  server = createServer(listener(handle as never, { pool: null, env: {}, ...options } as never))
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
  return "http://127.0.0.1:" + (server.address() as AddressInfo).port
}
afterEach(() => new Promise((done) => server.close(done)))
it("ignora la identidad que envía el visitante y usa su propia cookie", async () => {
  const seen: (string | null)[] = []
  const base = await start((request: Request) => {
    seen.push(request.headers.get("oai-authenticated-user-id"))
    return new Response("ok")
  })
  const headers = { "oai-authenticated-user-id": "otra-persona" }
  const first = await fetch(base + "/api/x", { headers })
  const cookie = first.headers.get("set-cookie")!
  expect(cookie).toContain("HttpOnly")
  expect(seen[0]).toMatch(/^[0-9a-f-]{36}$/)
  const second = await fetch(base + "/api/x", { headers: { ...headers, cookie: cookie.split(";")[0] } })
  expect(second.headers.get("set-cookie")).toBeNull()
  expect(seen[1]).toBe(seen[0])
  await fetch(base + "/", { headers })
  expect(seen[2]).toBeNull()
})
it("conserva las cookies que envía la API junto a la del comprador", async () => {
  const headers = new Headers([
    ["set-cookie", "admin=1; HttpOnly"],
    ["set-cookie", "otra=2"],
  ])
  const base = await start(() => new Response("ok", { headers }))
  const cookies = (await fetch(base + "/api/x")).headers.getSetCookie()
  expect(cookies).toHaveLength(3)
  expect(cookies.slice(0, 2)).toEqual(["admin=1; HttpOnly", "otra=2"])
})
it("acepta el origen de la tienda detrás del proxy HTTPS y rechaza otros", async () => {
  const base = await start((request: Request, env: Bindings) => api(request, env))
  const send = (origin: string) =>
    fetch(base + "/api/orders", {
      method: "POST",
      headers: { origin, "x-forwarded-proto": "https", "Content-Type": "application/json" },
      body: "{}",
    })
  const result = await send(base.replace("http:", "https:"))
  expect(result.status).toBe(400)
  expect(result.headers.get("set-cookie")).toContain("Secure")
  expect((await send("https://otra.example")).status).toBe(403)
})
it("limita los pedidos seguidos de un visitante", async () => {
  const base = await start(() => new Response("ok"))
  const send = () => fetch(base + "/api/orders", { method: "POST" })
  for (let i = 0; i < 20; i++) expect((await send()).status).toBe(200)
  const blocked = await send()
  expect(blocked.status).toBe(429)
  expect(blocked.headers.get("retry-after")).toBe("900")
  expect((await fetch(base + "/api/tienda")).status).toBe(200)
})
it("informa el estado de la base de datos sin exponer el error", async () => {
  const query = vi
    .fn()
    .mockResolvedValueOnce({ rows: [] })
    .mockRejectedValueOnce(new Error("clave secreta"))
  vi.spyOn(console, "error").mockImplementation(() => {})
  const base = await start(() => new Response(), { pool: { query } })
  expect(await (await fetch(base + "/api/health")).json()).toEqual({ ok: true, database: "conectada" })
  const text = await (await fetch(base + "/api/health")).text()
  expect(text).toContain("sin conexión")
  expect(text).not.toContain("secreta")
})
it("rechaza cuerpos enormes y sigue en pie cuando algo falla", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  const base = await start((request: Request) => {
    decodeURIComponent(new URL(request.url).pathname)
    throw new Error("falla")
  })
  expect((await fetch(base + "/api/x", { method: "POST", body: "a".repeat(70_000) })).status).toBe(413)
  expect((await fetch(base + "/%zz")).status).toBe(400)
  expect((await fetch(base + "/")).status).toBe(500)
  expect(await (await fetch(base + "/api/health")).json()).toEqual({
    ok: true,
    database: "sin configurar",
  })
})
it("traduce las consultas de D1 a Postgres", async () => {
  await start(() => new Response())
  const query = vi.fn().mockResolvedValue({ rows: [{ total: 1 }] })
  const stmt = database({ query })
    .prepare("SELECT total FROM orders WHERE ref=? AND owner=?")
    .bind("r", "o")
  expect(await stmt.first()).toEqual({ total: 1 })
  expect(await stmt.all()).toEqual({ results: [{ total: 1 }] })
  expect(query).toHaveBeenCalledWith("SELECT total FROM orders WHERE ref=$1 AND owner=$2", ["r", "o"])
  query.mockResolvedValue({ rows: [] })
  expect(await stmt.first()).toBeNull()
})

it("envía los encabezados de seguridad en todas las respuestas", async () => {
  const base = await start(() => new Response("ok"))
  for (const path of ["/", "/api/x", "/api/health", "/%zz"]) {
    const { headers } = await fetch(base + path)
    expect(headers.get("x-frame-options")).toBe("DENY")
    expect(headers.get("x-content-type-options")).toBe("nosniff")
    expect(headers.get("content-security-policy")).toContain("frame-ancestors 'none'")
    expect(headers.get("strict-transport-security")).toBeNull()
  }
  const secure = await fetch(base + "/", { headers: { "x-forwarded-proto": "https" } })
  expect(secure.headers.get("strict-transport-security")).toBe("max-age=31536000")
})
it("respeta la política de contenido que define cada página", async () => {
  const headers = { "Content-Security-Policy": "default-src 'self'" }
  const base = await start(() => new Response("ok", { headers }))
  expect((await fetch(base + "/")).headers.get("content-security-policy")).toBe("default-src 'self'")
})
it("rechaza métodos no admitidos y conserva HEAD", async () => {
  const base = await start(() => new Response("ok"))
  const { port } = new URL(base)
  const status = await new Promise((done) =>
    request({ port, host: "127.0.0.1", method: "TRACE" }, (res) => done(res.resume().statusCode)).end(),
  )
  expect(status).toBe(405)
  expect((await fetch(base + "/", { method: "HEAD" })).status).toBe(200)
})
it("limita por visitante los ingresos y las peticiones a la API, sin afectar al resto", async () => {
  const base = await start(() => new Response("ok"), { visitorHeader: "cf-connecting-ip" })
  const send = async (path: string, ip?: string, forged = "") =>
    (
      await fetch(base + path, {
        headers: { "x-forwarded-for": forged, ...(ip ? { "cf-connecting-ip": ip } : {}) },
      })
    ).status
  for (let i = 0; i < 10; i++) expect(await send("/api/admin/login", "203.0.113.1")).toBe(200)
  // Cambiar X-Forwarded-For no sirve para evitar el límite.
  expect(await send("/api/admin/login", "203.0.113.1", "198.51.100.9")).toBe(429)
  expect(await send("/api/admin/login", "203.0.113.2")).toBe(200)
  expect(await send("/api/admin", "203.0.113.1")).toBe(200)
  for (let i = 0; i < 120; i++) await send("/api/x", "203.0.113.3")
  expect(await send("/api/x", "203.0.113.3")).toBe(429)
  expect(await send("/", "203.0.113.3")).toBe(200)
  expect(await send("/api/health", "203.0.113.3")).toBe(200)
  // Sin la dirección del visitante no hay límite común: dejaría fuera a todos a la vez.
  for (let i = 0; i < 12; i++) expect(await send("/api/admin/login")).toBe(200)
})
it("reinicia la cuenta al terminar el plazo", () => {
  let time = 0
  const allow = limiter(1, 1000, () => time)
  expect([allow("a"), allow("a"), allow("b")]).toEqual([true, false, true])
  time = 1000
  expect(allow("a")).toBe(true)
})
it("identifica al visitante por su conexión y agrupa cada bloque IPv6", () => {
  const visitor = (address: string, ip?: string, header?: string) =>
    visitorOf(
      { headers: { "cf-connecting-ip": ip }, socket: { remoteAddress: address } } as never,
      header,
    )
  expect(visitor("10.0.0.1", "203.0.113.1")).toBe("10.0.0.1")
  expect(visitor("10.0.0.1", "203.0.113.1", "cf-connecting-ip")).toBe("203.0.113.1")
  expect(visitor("10.0.0.1", undefined, "cf-connecting-ip")).toBeNull()
  expect(visitor("::ffff:127.0.0.1")).toBe("::ffff:127.0.0.1")
  expect(visitor("2001:db8:0:1::5")).toBe("2001:db8:0:1")
  expect(visitor("2001:0DB8::1:2:3:4:5")).toBe("2001:db8:0:1")
  expect(visitor("2001:db8:0:1:a:b:c:d")).toBe("2001:db8:0:1")
})
