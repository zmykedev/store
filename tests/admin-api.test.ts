// @vitest-environment node
import { PGlite } from "@electric-sql/pglite"
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest"
import { migrate } from "@/scripts/migrations.mjs"
import { database } from "@/scripts/server.mjs"
import { api, type Bindings } from "@/worker/api"
const db = new PGlite()
const origin = "https://tienda.example"
const good = { email: "yo@tienda.cl", password: "una-clave-larga" }
let env: Bindings
beforeAll(() => migrate(db))
beforeEach(async () => {
  await db.exec("delete from admin_sessions; delete from login_failures")
  env = {
    DB: database(db) as unknown as Bindings["DB"],
    ADMIN_EMAIL: "Yo@Tienda.cl",
    ADMIN_PASSWORD: good.password,
  }
})
afterAll(() => db.close())
const send = (
  path: string,
  method = "GET",
  data?: unknown,
  headers: Record<string, string> = {},
  base = origin,
) =>
  api(
    new Request(base + "/api/admin" + path, {
      method,
      headers: { origin: base, "Content-Type": "application/json", ...headers },
      body: typeof data === "string" ? data : JSON.stringify(data),
    }),
    env,
  )
const login = async () => (await send("/login", "POST", good)).headers.get("set-cookie")!
const cookie = (header: string) => ({ cookie: "otra=1; " + header.split(";")[0] })
const count = async (table: string) => (await db.query("select * from " + table)).rows.length
it("exige una sesión y no acepta identidades enviadas por el navegador", async () => {
  expect((await send("")).status).toBe(401)
  expect((await send("", "GET", undefined, { "oai-authenticated-user-id": "admin" })).status).toBe(401)
  expect((await send("", "GET", undefined, { cookie: "admin=" + "a".repeat(64) })).status).toBe(401)
  expect((await send("", "GET", undefined, { cookie: "admin=' or 1=1" })).status).toBe(401)
})
it("entra con el correo en cualquier forma, lee los totales y cierra la sesión", async () => {
  const response = await send("/login", "POST", { ...good, email: " YO@tienda.cl " })
  expect(response.status).toBe(200)
  const header = response.headers.get("set-cookie")!
  for (const flag of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/api/admin"])
    expect(header).toContain(flag)
  const session = cookie(header)
  expect(await (await send("", "GET", undefined, session)).json()).toEqual({ products: 1, orders: 0 })
  const { rows } = await db.query<{ token_hash: string }>("select token_hash from admin_sessions")
  expect(header).not.toContain(rows[0].token_hash)
  const out = await send("/logout", "POST", {}, session)
  expect(out.headers.get("set-cookie")).toContain("Max-Age=0")
  expect((await send("", "GET", undefined, session)).status).toBe(401)
  expect((await send("/logout", "POST", {})).status).toBe(200)
})
it("rechaza credenciales incorrectas y limita los intentos", async () => {
  for (const bad of [{ password: "una-clave-largA" }, { password: "" }, { email: "otro@tienda.cl" }])
    expect((await send("/login", "POST", { ...good, ...bad })).status).toBe(401)
  expect(await count("admin_sessions")).toBe(0)
  expect(await count("login_failures")).toBe(3)
  await db.exec("insert into login_failures select now() from generate_series(1, 197)")
  expect((await send("/login", "POST", good)).status).toBe(429)
  await db.exec("update login_failures set failed_at = now() - interval '16 minutes'")
  expect((await send("/login", "POST", good)).status).toBe(200)
})
it("deja sin efecto las sesiones vencidas y las anteriores a un cambio de contraseña", async () => {
  const session = cookie(await login())
  expect((await send("", "GET", undefined, session)).status).toBe(200)
  env.ADMIN_PASSWORD = "otra-clave-larga"
  expect((await send("", "GET", undefined, session)).status).toBe(401)
  env.ADMIN_PASSWORD = good.password
  await db.exec("update admin_sessions set expires_at = now() - interval '1 second'")
  expect((await send("", "GET", undefined, session)).status).toBe(401)
})
it("rechaza peticiones de otros sitios o mal formadas", async () => {
  const other = { origin: "https://otra.example" }
  expect((await send("/login", "POST", good, other)).status).toBe(403)
  expect((await send("/logout", "POST", {}, other)).status).toBe(403)
  expect((await send("/login", "POST", good, { "Content-Type": "text/plain" })).status).toBe(415)
  expect((await send("/login", "POST", "a".repeat(2001))).status).toBe(413)
  for (const data of ["mal", "null", {}, { email: 1, password: "x" }])
    expect((await send("/login", "POST", data)).status).toBe(400)
  expect((await send("/login")).status).toBe(405)
  expect((await send("", "POST", {})).status).toBe(405)
  expect((await send("/otra")).status).toBe(401)
})
it("queda cerrada si falta configurarla o si la contraseña es corta", async () => {
  env.ADMIN_PASSWORD = "corta"
  expect((await send("/login", "POST", { ...good, password: "corta" })).status).toBe(503)
  env.ADMIN_PASSWORD = undefined
  expect((await send("/login", "POST", { ...good, password: "" })).status).toBe(503)
  env = { ...env, ADMIN_EMAIL: undefined, ADMIN_PASSWORD: good.password }
  expect((await send("")).status).toBe(503)
  env = { ADMIN_EMAIL: good.email, ADMIN_PASSWORD: good.password } as Bindings
  expect((await send("")).status).toBe(503)
})
it("en desarrollo, sin https, la cookie no exige conexión segura", async () => {
  const response = await send("/login", "POST", good, {}, "http://localhost:3000")
  expect(response.headers.get("set-cookie")).not.toContain("Secure")
})
it("acepta la contraseña aunque se haya pegado con espacios alrededor", async () => {
  env.ADMIN_PASSWORD = good.password + "\n"
  expect((await send("/login", "POST", good)).status).toBe(200)
  expect((await send("/login", "POST", { ...good, password: ` ${good.password} ` })).status).toBe(200)
  expect((await send("/login", "POST", { ...good, password: "una-clave larga" })).status).toBe(401)
})
it("dice qué falta: la base, el acceso, las tablas o la conexión", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {})
  const reasons = async () => [
    (await (await send("")).json()).reason,
    (await (await send("/login", "POST", good)).json()).reason,
  ]
  const ready = env
  env = { ...ready, DB: undefined } as unknown as Bindings
  expect(await reasons()).toEqual(["base", "base"])
  env = { ...ready, ADMIN_PASSWORD: "corta" }
  expect(await reasons()).toEqual(["acceso", "acceso"])
  const empty = new PGlite()
  env = { ...ready, DB: database(empty) as unknown as Bindings["DB"] }
  expect(await reasons()).toEqual(["tablas", "tablas"])
  await empty.close()
  const down = { query: () => Promise.reject(new Error("clave secreta")) }
  env = { ...ready, DB: database(down) as unknown as Bindings["DB"] }
  expect(await reasons()).toEqual(["conexion", "conexion"])
  expect(await (await send("")).text()).not.toContain("secreta")
  expect(log).toHaveBeenCalled()
})
