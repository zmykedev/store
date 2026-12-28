// @vitest-environment node
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { afterEach, expect, it, vi } from "vitest"
import { database, listener } from "@/scripts/server.mjs"
import { api, type Bindings } from "@/worker/api"
let server: Server
const start = async (handle: unknown, options: object = {}) => {
  server = createServer(listener(handle as never, { pool: null, env: {}, ...options } as never))
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
  return "http://127.0.0.1:" + (server.address() as AddressInfo).port
}
afterEach(() => new Promise((done) => server.close(done)))
const items = [{ id: "audio-pro", size: "Grafito", quantity: 1 }]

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
it("acepta la compra de ejemplo detrás del proxy HTTPS y rechaza otros orígenes", async () => {
  const base = await start((request: Request, env: Bindings) => api(request, env))
  const send = (origin: string) =>
    fetch(base + "/api/checkout", {
      method: "POST",
      headers: { origin, "x-forwarded-proto": "https", "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    })
  const result = await send(base.replace("http:", "https:"))
  expect(await result.json()).toEqual({ preview: true, total: 38980 })
  expect(result.headers.get("set-cookie")).toContain("Secure")
  expect((await send("https://otra.example")).status).toBe(403)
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
