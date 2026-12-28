// @vitest-environment node
import { DatabaseSync, type SQLInputValue } from "node:sqlite"
import { readFileSync, readdirSync } from "node:fs"
import { createHmac } from "node:crypto"
import { api, preference, type Bindings } from "@/worker/api"
import { beforeEach, afterEach, expect, it, vi } from "vitest"
let db: DatabaseSync, env: Bindings
const origin = "https://tienda.example"
const items = [{ id: "audio-pro", size: "Grafito", quantity: 1 }]
beforeEach(() => {
  db = new DatabaseSync(":memory:")
  for (const name of readdirSync("drizzle")
    .filter((n) => n.endsWith(".sql"))
    .sort())
    db.exec(readFileSync("drizzle/" + name, "utf8"))
  env = {
    DB: {
      prepare(stmt: string) {
        const sql = db.prepare(stmt)
        return {
          bind(...args: SQLInputValue[]) {
            return {
              first: () => sql.get(...args),
              run: () => sql.run(...args),
              all: () => ({ results: sql.all(...args) }),
            }
          },
        }
      },
    } as unknown as Bindings["DB"],
  }
})
afterEach(() => db.close())
const send = (path: string, method = "GET", data?: unknown, headers: Record<string, string> = {}) =>
  api(
    new Request(origin + "/api/" + path, {
      method,
      headers: {
        origin,
        "Content-Type": "application/json",
        "oai-authenticated-user-id": "tester",
        ...headers,
      },
      body: typeof data === "string" ? data : JSON.stringify(data),
    }),
    env,
  )
it("requiere usuario, contexto de origen y JSON válido", async () => {
  const data = { items }
  expect((await send("checkout", "POST", data, { "oai-authenticated-user-id": "" })).status).toBe(401)
  expect((await send("checkout")).status).toBe(405)
  expect((await send("tasks")).status).toBe(404)
  expect((await send("checkout", "POST", data, { origin: "https://otra.example" })).status).toBe(403)
  expect((await send("checkout", "POST", data, { "Content-Type": "text/plain" })).status).toBe(415)
  expect((await send("checkout", "POST", "a".repeat(8001))).status).toBe(413)
  expect((await send("checkout", "POST", "bad")).status).toBe(400)
})
it("sin credenciales no realiza ninguna petición externa", async () => {
  const fetch = vi.spyOn(globalThis, "fetch")
  for (const data of [
    {},
    null,
    { items: [] },
    { items: [...items, ...items] },
    { items: [{ ...items[0], quantity: -3 }] },
  ]) {
    expect((await send("checkout", "POST", data)).status).toBe(400)
  }
  expect(await (await send("checkout", "POST", { items })).json()).toEqual({
    preview: true,
    total: 38980,
  })
  expect(fetch).not.toHaveBeenCalled()
})
it("usa la tarifa del catálogo aunque el navegador intente cambiarla", async () => {
  env.MP_ACCESS_TOKEN = "test-only"
  const url = "https://sandbox.mercadopago.cl/checkout/v1/redirect?pref_id=test"
  const mock = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(Response.json({ sandbox_init_point: url }))
  const result = await send("checkout", "POST", { items: [{ ...items[0], unit_price: 1 }] })
  expect(await result.json()).toEqual({ url })
  const args = mock.mock.calls[0]
  expect(args[0]).toContain("/checkout/preferences")
  const body = JSON.parse(String(args[1]?.body))
  expect(body.items[0].unit_price).toBe(34990)
  expect(body.items[1].unit_price).toBe(3990)
  expect(body.back_urls.success).toContain(body.external_reference)
  expect(preference([{ ...items[0], quantity: 3 }], origin, "ref").items).toHaveLength(1)
  expect(db.prepare("select total from orders").get()?.total).toBe(38980)
})
it("no redirige a un destino no verificado ni a un pago de producción", async () => {
  env.MP_ACCESS_TOKEN = "test-only"
  const mock = vi.spyOn(globalThis, "fetch")
  for (const response of [
    new Response(null, { status: 403 }),
    Response.json({}),
    Response.json({ sandbox_init_point: "https://other.example/checkout" }),
  ]) {
    mock.mockResolvedValueOnce(response)
    expect((await send("checkout", "POST", { items })).status).toBe(502)
  }
  mock.mockRejectedValueOnce(new Error("timeout"))
  expect((await send("checkout", "POST", { items })).status).toBe(502)
})
const paid = {
  currency_id: "CLP",
  status: "approved",
  live_mode: false,
  external_reference: "ref",
  transaction_amount: 38980,
}
const insert = () =>
  db.exec("INSERT INTO orders (ref,owner,items,total) VALUES ('ref','tester','[]',38980)")
it("verifica referencia, propietario, moneda, modo y monto con el proveedor", async () => {
  const path = "payment?id=123&ref=ref"
  expect((await send(path)).status).toBe(400)
  env.MP_ACCESS_TOKEN = "test-only"
  expect((await send("payment")).status).toBe(400)
  const mock = vi.spyOn(globalThis, "fetch")
  mock.mockResolvedValueOnce(new Response(null, { status: 404 }))
  expect((await send(path)).status).toBe(502)
  mock.mockResolvedValueOnce(Response.json(paid))
  expect((await send("payment?id=123&ref=no")).status).toBe(400)
  mock.mockResolvedValueOnce(Response.json(paid))
  expect((await send(path)).status).toBe(404)
  insert()
  mock.mockResolvedValueOnce(Response.json(paid))
  expect((await send(path, "GET", undefined, { "oai-authenticated-user-id": "b" })).status).toBe(404)
  for (const patch of [{ live_mode: true }, { currency_id: "USD" }, { transaction_amount: 1 }]) {
    mock.mockResolvedValueOnce(Response.json({ ...paid, ...patch }))
    expect((await send(path)).status).toBe(409)
  }
  mock.mockResolvedValueOnce(Response.json(paid))
  expect(await (await send(path)).json()).toEqual({ status: "approved" })
  expect(db.prepare("select status from orders").get()?.status).toBe("approved")
})
it("solo procesa avisos de pago autenticados y consulta el estado real", async () => {
  env.MP_ACCESS_TOKEN = "test-only"
  env.MP_WEBHOOK_SECRET = "prueba"
  const path = "webhook?data.id=123"
  expect((await send(path, "POST")).status).toBe(401)
  const post = (mac: string) =>
    send(path, "POST", {}, { "x-request-id": "abc", "x-signature": "ts=123,v1=" + mac })
  expect((await post("0".repeat(64))).status).toBe(401)
  insert()
  const signature = createHmac("sha256", "prueba").update("id:123;request-id:abc;ts:123;").digest("hex")
  vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(paid))
  expect((await post(signature)).status).toBe(200)
  expect((await post(signature)).status).toBe(200)
  expect(db.prepare("select count(*) as count from orders where payment_id='123'").get()?.count).toBe(1)
})
it("acepta el pack con sus tres tallas y rechaza combinaciones que no existen", async () => {
  const pack = { id: "pack-zapatillas-agua", size: "3 pares, tallas 36-37, 40-41 y 44-45", quantity: 1 }
  const good = await send("checkout", "POST", { items: [...items, pack] })
  expect(await good.json()).toEqual({ preview: true, total: 73970 })
  expect(preference([pack], origin, "ref").items[0]).toMatchObject({
    title: "Zapatillas de Agua Unisex · 3 pares, tallas 36-37, 40-41 y 44-45",
    unit_price: 34990,
  })
  const single = { ...pack, size: "1 par, talla 40-41" }
  expect(preference([single], origin, "ref").items[0].unit_price).toBe(14990)
  const both = await send("checkout", "POST", { items: [pack, single] })
  expect(await both.json()).toEqual({ preview: true, total: 53970 })
  const bad = { ...pack, size: "3 pares, tallas 36-37 y 40-41" }
  expect((await send("checkout", "POST", { items: [bad] })).status).toBe(400)
})
