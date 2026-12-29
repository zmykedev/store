// @vitest-environment node
import { PGlite } from "@electric-sql/pglite"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { migrate } from "@/scripts/migrations.mjs"
import { database } from "@/scripts/server.mjs"
import { api, type Bindings } from "@/worker/api"
import { saveSetting } from "@/worker/settings"
const db = new PGlite()
const origin = "https://tienda.example"
let env: Bindings
let session = ""
const customer = {
  name: "Ana  Pérez\nSoto",
  phone: "9 8765 4321",
  region: "Maule",
  comuna: "Talca",
  address: "Calle Uno 123",
  extra: "Depto. 4",
  delivery: "concierge",
}
const items = [
  { id: "luz", size: "Blanca", quantity: 2 },
  { id: "luz", size: "Azul", quantity: 1 },
]
const order = (patch: object = {}) => ({
  request: crypto.randomUUID(),
  items,
  customer,
  total: 28980,
  ...patch,
})
const rows = async (sql: string) => (await db.query<Record<string, unknown>>(sql)).rows
const stock = async () =>
  (await rows("select stock from variants order by position")).map((r) => r.stock)
const send = (path: string, method: string, data?: unknown, headers: Record<string, string> = {}) =>
  api(
    new Request(origin + "/api/" + path, {
      method,
      headers: { origin, "Content-Type": "application/json", ...headers },
      body: typeof data === "string" ? data : JSON.stringify(data),
    }),
    env,
  )
const place = (patch?: object) => send("orders", "POST", order(patch))
const owner = (path = "", method = "GET", data?: unknown, headers: Record<string, string> = {}) =>
  send("admin/orders" + path, method, data, { cookie: session, ...headers })
const move = (number: number, status: string) => owner("/" + number, "POST", { status })
const shipping = { price: 3990, freeFrom: 50000, regions: { Aysén: 9990 }, minDays: 5, maxDays: 10 }
beforeAll(async () => {
  await migrate(db)
  env = {
    DB: database(db) as unknown as Bindings["DB"],
    ADMIN_EMAIL: "yo@tienda.cl",
    ADMIN_PASSWORD: "una-clave-larga",
  }
  const login = await send("admin/login", "POST", { email: "yo@tienda.cl", password: "una-clave-larga" })
  session = login.headers.get("set-cookie")!.split(";")[0]
})
beforeEach(async () => {
  await db.exec(`
    delete from orders; delete from store_settings; delete from products; delete from categories;
    insert into categories (id, name) values ('hogar', 'Hogar');
    insert into products (id, category_id, name, visible) values ('luz', 'hogar', 'Luz', true);
    insert into variants (product_id, name, price, stock, position)
      values ('luz', 'Blanca', 9995, 3, 1), ('luz', 'Azul', 5000, null, 2);
  `)
  await saveSetting(env.DB, "whatsapp", { number: "+56 9 1111 2222" })
  await saveSetting(env.DB, "shipping", shipping)
})
afterAll(() => db.close())

it("guarda el pedido con número y devuelve la confirmación escrita y el enlace", async () => {
  const response = await place()
  expect(response.status).toBe(200)
  const saved = await response.json()
  expect(saved).toMatchObject({ subtotal: 24990, shipping: 3990, total: 28980 })
  expect(saved.number).toBeGreaterThan(1000)
  const url = new URL(saved.whatsapp)
  expect(url.origin + url.pathname).toBe("https://wa.me/56911112222")
  const text = url.searchParams.get("text")!
  expect(text).toContain(saved.text)
  for (const part of [
    "Pedido " + saved.number,
    "2 x Luz, Blanca: $19.990",
    "1 x Luz, Azul: $5.000",
    "Envío: $3.990",
    "Total: $28.980",
    "Nombre: Ana Pérez Soto",
    "Teléfono: +56 9 8765 4321",
    "Dirección: Calle Uno 123, Depto. 4, Talca, Maule",
    "Entrega: en conserjería",
  ])
    expect(text).toContain(part)
  expect(await stock()).toEqual([3, null])
})
it("no guarda dos veces el mismo pedido al reintentar", async () => {
  const same = order()
  const [a, b] = await Promise.all([send("orders", "POST", same), send("orders", "POST", same)])
  const again = await send("orders", "POST", same)
  const [x, y, z] = await Promise.all([a.json(), b.json(), again.json()])
  expect([y.number, z.number]).toEqual([x.number, x.number])
  expect(await rows("select number from orders")).toHaveLength(1)
  expect(await rows("select * from order_items")).toHaveLength(2)
})
it("usa los precios de la base y pide aceptar un total distinto", async () => {
  const cheap = await place({ total: 1, items: items.map((i) => ({ ...i, price: 1 })) })
  expect(cheap.status).toBe(409)
  expect(await cheap.json()).toEqual({
    error: 409,
    reason: "total",
    subtotal: 24990,
    shipping: 3990,
    total: 28980,
  })
  expect(await rows("select * from orders")).toEqual([])
})
it("cobra el envío de la región y lo regala desde el monto definido", async () => {
  const south = { ...customer, region: "Aysén", comuna: "Coyhaique" }
  expect((await (await place({ customer: south, total: 34980 })).json()).shipping).toBe(9990)
  const many = [{ id: "luz", size: "Azul", quantity: 8 }]
  await db.exec("update variants set price = 7000 where name = 'Azul'")
  expect((await (await place({ items: many, total: 56000 })).json()).shipping).toBe(0)
})
it("rechaza lo que no existe, está oculto o no alcanza", async () => {
  const missing = async (list: object[]) => {
    const response = await place({ items: list })
    expect(response.status).toBe(409)
    return (await response.json()).items
  }
  const white = { id: "luz", size: "Blanca" }
  expect(await missing([{ ...white, quantity: 4 }, items[1]])).toEqual([white])
  expect(await missing([{ id: "luz", size: "Roja", quantity: 1 }])).toEqual([
    { id: "luz", size: "Roja" },
  ])
  await db.exec("update products set visible = false")
  expect(await missing([items[1]])).toEqual([{ id: "luz", size: "Azul" }])
  expect(await rows("select * from orders")).toEqual([])
})
it("no recibe pedidos sin WhatsApp, sin condiciones de envío o sin base", async () => {
  const closed = async () => {
    const response = await place()
    return [response.status, (await response.json()).reason]
  }
  await db.exec("delete from store_settings where section = 'whatsapp'")
  expect(await closed()).toEqual([503, "cerrado"])
  await saveSetting(env.DB, "whatsapp", { number: "+56 9 1111 2222" })
  await db.exec("delete from store_settings where section = 'shipping'")
  expect(await closed()).toEqual([503, "cerrado"])
  const ready = env
  env = { ...env, DB: undefined } as unknown as Bindings
  expect(await closed()).toEqual([503, "cerrado"])
  env = ready
})
it("rechaza pedidos incompletos o mal formados", async () => {
  for (const patch of [
    { items: [] },
    { items: "luz" },
    { items: [null] },
    { items: [items[0], items[0]] },
    { items: [{ ...items[0], quantity: -1 }] },
    { items: [{ ...items[0], quantity: 1.5 }] },
    { items: [{ ...items[0], quantity: 9 }] },
    { items: Array(26).fill(items[0]) },
    { customer: null },
    { customer: { ...customer, phone: "2 2345 6789" } },
    { customer: { ...customer, comuna: "Providencia" } },
    { customer: { ...customer, region: "constructor" } },
    { customer: { ...customer, delivery: "drone" } },
    { customer: { ...customer, name: 1 } },
    { request: "1" },
  ])
    expect((await place(patch)).status, JSON.stringify(patch)).toBe(400)
  expect((await send("orders", "POST", "null")).status).toBe(400)
  expect((await send("orders", "POST", "mal")).status).toBe(400)
})
it("exige método, origen, formato y tamaño correctos", async () => {
  expect((await send("orders", "GET")).status).toBe(405)
  expect((await send("orders", "POST", order(), { origin: "https://otra.example" })).status).toBe(403)
  expect((await send("orders", "POST", order(), { "Content-Type": "text/plain" })).status).toBe(415)
  expect((await send("orders", "POST", "a".repeat(8001))).status).toBe(413)
  expect((await send("checkout", "POST", {})).status).toBe(404)
  expect((await send("webhook", "POST", {})).status).toBe(404)
})
it("solo el dueño ve los pedidos y cambia su estado", async () => {
  const { number } = await (await place()).json()
  expect((await send("admin/orders", "GET")).status).toBe(401)
  expect((await send("admin/orders/" + number, "POST", { status: "confirmed" })).status).toBe(401)
  const other = { origin: "https://otra.example" }
  expect((await owner("/" + number, "POST", { status: "confirmed" }, other)).status).toBe(403)
  expect((await owner("/" + number, "POST", {}, { "Content-Type": "text/plain" })).status).toBe(415)
  expect((await owner("/" + number)).status).toBe(405)
  expect((await owner("", "POST", {})).status).toBe(405)
  expect((await owner("/1", "POST", { status: "confirmed" })).status).toBe(404)
  for (const data of [null, {}, { status: "new" }, { status: "otro" }])
    expect((await owner("/" + number, "POST", data)).status).toBe(400)
})
it("confirmar descuenta el stock una vez y cancelar lo devuelve", async () => {
  const { number } = await (await place()).json()
  const both = await Promise.all([move(number, "confirmed"), move(number, "confirmed")])
  expect(both.map((r) => r.status).sort()).toEqual([200, 409])
  expect(await stock()).toEqual([1, null])
  expect((await move(number, "shipped")).status).toBe(409)
  expect((await (await move(number, "paid")).json()).order.status).toBe("paid")
  expect(await stock()).toEqual([1, null])
  expect((await move(number, "cancelled")).status).toBe(200)
  expect(await stock()).toEqual([3, null])
  expect((await move(number, "confirmed")).status).toBe(409)
})
it("cancelar un pedido nuevo no suma stock, y despachar es el último paso", async () => {
  const first = await (await place()).json()
  await move(first.number, "cancelled")
  expect(await stock()).toEqual([3, null])
  const second = await (await place()).json()
  for (const status of ["confirmed", "paid", "shipped"])
    expect((await move(second.number, status)).status).toBe(200)
  expect((await move(second.number, "cancelled")).status).toBe(409)
})
it("no confirma sin stock suficiente", async () => {
  const [a, b] = [await (await place()).json(), await (await place()).json()]
  expect((await move(a.number, "confirmed")).status).toBe(200)
  const response = await move(b.number, "confirmed")
  expect(response.status).toBe(409)
  expect(await response.json()).toMatchObject({ reason: "stock", order: { status: "new" } })
  expect(await stock()).toEqual([1, null])
})
it("lista del más nuevo al más antiguo, por estado y por páginas", async () => {
  const first = await (await place()).json()
  const second = await (await place()).json()
  await move(first.number, "cancelled")
  const list = async (query = "") =>
    (await (await owner(query)).json()) as { orders: { number: number }[] }
  expect((await list()).orders.map((o) => o.number)).toEqual([second.number, first.number])
  expect((await list("?status=new")).orders).toMatchObject([
    { number: second.number, name: "Ana Pérez Soto", delivery: "concierge", total: 28980 },
  ])
  expect((await list("?before=" + second.number)).orders).toMatchObject([{ number: first.number }])
  expect((await owner("?status=otro")).status).toBe(400)
  expect((await owner("?before=x")).status).toBe(400)
  await db.exec(`insert into orders (customer_name, phone, region, comuna, address, subtotal, shipping)
    select 'Ana', '+56900000000', 'Maule', 'Talca', 'Calle 1', 1, 0 from generate_series(1, 50)`)
  const page = await list()
  expect(page).toMatchObject({ more: true })
  expect(page.orders).toHaveLength(50)
})
it("entrega los datos para transferir solo en pedidos confirmados", async () => {
  const { number } = await (await place()).json()
  const bank = { holder: "Yo", rut: "11.111.111-1", bank: "Banco", type: "Vista", number: "12345" }
  expect(await saveSetting(env.DB, "bank", { ...bank, email: "yo@tienda.cl" })).toBeNull()
  const read = async () => (await (await owner()).json()).orders[0].transfer
  expect(await read()).toBeUndefined()
  const { order: confirmed } = await (await move(number, "confirmed")).json()
  expect(confirmed.transfer).toContain("Total a transferir: $28.980")
  expect(await read()).toContain("Pedido " + number)
  const other = await (await place({ items: [items[1]], total: 8990 })).json()
  expect(JSON.stringify(other)).not.toContain("12345")
})
it("anota las compras de un pedido pagado, sin mostrarlas al cliente", async () => {
  await db.exec(`insert into variant_suppliers (variant_id, url, cost)
    select id, 'https://proveedor.example/1', 2000 from variants where name = 'Azul'`)
  const same = order()
  const { number } = await (await send("orders", "POST", same)).json()
  const buy = (data: unknown, method = "POST", headers = {}) =>
    owner(`/${number}/purchases`, method, data, headers)
  const purchase = { supplierOrder: "8123 4567", tracking: "", cost: 2000 }
  expect((await buy(purchase)).status).toBe(409)
  await move(number, "confirmed")
  await move(number, "paid")
  for (const wrong of [
    null,
    {},
    { ...purchase, supplierOrder: "<b>" },
    { ...purchase, tracking: "a b" },
    { ...purchase, cost: 1.5 },
    { ...purchase, cost: "1" },
    { ...purchase, cost: -1 },
  ])
    expect((await buy(wrong)).status, JSON.stringify(wrong)).toBe(422)
  const first = await (await buy(purchase)).json()
  expect(first.order).toMatchObject({
    supplies: [
      { variant: "Azul", quantity: 1, url: "https://proveedor.example/1", cost: 2000 },
      { variant: "Blanca", quantity: 2, url: null, cost: null },
    ],
    purchases: [{ supplierOrder: "81234567", tracking: null, cost: 2000 }],
  })
  // El mismo número corrige la compra anterior.
  await buy({ ...purchase, tracking: "lp00123cl", cost: null })
  await buy({ supplierOrder: "999" })
  await move(number, "shipped")
  const { waiting, orders } = await (await owner()).json()
  expect(waiting).toBe(0)
  expect(orders[0].purchases).toEqual([
    { supplierOrder: "81234567", tracking: "LP00123CL", cost: null },
    { supplierOrder: "999", tracking: null, cost: null },
  ])
  expect(await (await send("orders", "POST", same)).text()).not.toMatch(/proveedor|8123|LP00123CL/)
  expect((await buy({}, "DELETE")).status).toBe(400)
  const left = await (await buy({ supplierOrder: "999" }, "DELETE")).json()
  expect(left.order.purchases).toHaveLength(1)
  expect((await owner("/1/purchases", "DELETE", { supplierOrder: "999" })).status).toBe(404)
  expect((await buy(undefined, "GET")).status).toBe(405)
  expect((await buy(purchase, "POST", { origin: "https://otra.example" })).status).toBe(403)
  expect((await buy(purchase, "POST", { cookie: "" })).status).toBe(401)
})
it("cuenta los pedidos nuevos aunque se filtre por otro estado", async () => {
  await place()
  await place()
  expect(await (await owner("?status=paid")).json()).toMatchObject({ waiting: 2, orders: [] })
})
