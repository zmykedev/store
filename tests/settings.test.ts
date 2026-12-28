// @vitest-environment node
import { PGlite } from "@electric-sql/pglite"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { migrate } from "@/scripts/migrations.mjs"
import { database } from "@/scripts/server.mjs"
import { api, type Bindings } from "@/worker/api"
import { rutOf, transferMessage, whatsappOf, type Settings } from "@/worker/settings"
import { deliveryTime, noTerms, phone, shippingFor, whatsappLink, type ShippingTerms } from "@/lib/terms"
const db = new PGlite()
const origin = "https://tienda.example"
const access = { email: "yo@tienda.cl", password: "una-clave-larga" }
const env = {
  DB: database(db) as unknown as Bindings["DB"],
  ADMIN_EMAIL: access.email,
  ADMIN_PASSWORD: access.password,
} as Bindings
const call = (path: string, data?: unknown, headers: Record<string, string> = {}, method = "") =>
  api(
    new Request(origin + path, {
      method: method || (data === undefined ? "GET" : "POST"),
      headers: { origin, "Content-Type": "application/json", ...headers },
      body: data === undefined ? undefined : typeof data === "string" ? data : JSON.stringify(data),
    }),
    env,
  )
let session: Record<string, string>
const save = (section: string, value: unknown) =>
  call("/api/admin/settings", { section, value }, session)
const problems = async (section: string, value: unknown) => {
  const response = await save(section, value)
  expect(response.status).toBe(422)
  return ((await response.json()) as { errors: Record<string, string> }).errors
}
// Datos inventados para las pruebas.
const seller = {
  name: "Tienda de Prueba SpA",
  rut: "11.111.111-1",
  address: "Calle Falsa 123, Santiago",
  email: "hola@tienda.example",
  representative: "",
}
const shipping: ShippingTerms = {
  price: 4000,
  freeFrom: 50000,
  regions: { Magallanes: 9000 },
  minDays: 5,
  maxDays: 15,
}
const bank = {
  holder: "Tienda de Prueba SpA",
  rut: "11.111.111-1",
  bank: "Banco Inventado",
  type: "Cuenta corriente",
  number: "0001234567",
  email: "pagos@tienda.example",
}
beforeAll(async () => {
  await migrate(db)
  const response = await call("/api/admin/login", access)
  session = { cookie: response.headers.get("set-cookie")!.split(";")[0] }
})
beforeEach(() => db.exec("delete from store_settings"))
afterAll(() => db.close())

it("no promete nada hasta que el dueño guarda las condiciones", async () => {
  expect(await (await call("/api/tienda")).json()).toEqual(noTerms)
  expect(shippingFor(10000, "Maule", noTerms)).toBeNull()
})
it("publica las condiciones guardadas y nunca los datos bancarios", async () => {
  expect((await save("seller", { ...seller, rut: "111111111" })).status).toBe(200)
  await save("whatsapp", { number: "+56 9 1234 5678" })
  await save("shipping", shipping)
  await save("returns", { paidBy: "store" })
  const saved = (await (await save("bank", { ...bank, number: "000-123 4567" })).json()) as Settings
  expect(saved.bank).toEqual(bank)
  const response = await call("/api/tienda")
  const text = await response.text()
  expect(JSON.parse(text)).toEqual({
    seller,
    whatsapp: "56912345678",
    shipping,
    returns: { paidBy: "store" },
  })
  expect(text).not.toContain(bank.number)
  expect(text).not.toContain(bank.email)
  expect(response.headers.get("cache-control")).toBe("no-store")
})
it("solo el dueño lee y cambia la configuración", async () => {
  expect((await call("/api/admin/settings")).status).toBe(401)
  expect((await call("/api/admin/settings", { section: "bank", value: bank })).status).toBe(401)
  const other = { ...session, origin: "https://otra.example" }
  expect((await call("/api/admin/settings", { section: "bank", value: bank }, other)).status).toBe(403)
  const plain = { ...session, "Content-Type": "text/plain" }
  expect((await call("/api/admin/settings", {}, plain)).status).toBe(415)
  expect((await call("/api/admin/settings", "a".repeat(8001), session)).status).toBe(413)
  expect((await call("/api/admin/settings", "mal", session)).status).toBe(400)
  expect((await call("/api/admin/settings", {}, session, "PUT")).status).toBe(405)
  expect((await call("/api/tienda", {})).status).toBe(405)
  expect(await (await call("/api/admin/settings", undefined, session)).json()).toEqual({
    ...noTerms,
    bank: null,
  })
})
it("una sección nueva reemplaza la anterior", async () => {
  await save("whatsapp", { number: "912345678" })
  await save("whatsapp", { number: "987654321" })
  expect(((await (await call("/api/tienda")).json()) as Settings).whatsapp).toBe("56987654321")
})
it("dice qué campo está mal y no guarda nada", async () => {
  const long = "a".repeat(201)
  expect(Object.keys(await problems("seller", {}))).toEqual(["name", "rut", "address", "email"])
  expect(Object.keys(await problems("seller", { ...seller, name: long, representative: long }))).toEqual(
    ["representative", "name"],
  )
  expect(await problems("whatsapp", { number: "123" })).toHaveProperty("number")
  expect(await problems("returns", { paidBy: "nadie" })).toHaveProperty("paidBy")
  expect(await problems("bank", { ...bank, number: "abc" })).toHaveProperty("number")
  expect(await problems("shipping", { ...shipping, price: -1, freeFrom: 0.5 })).toMatchObject({
    price: expect.any(String),
    freeFrom: expect.any(String),
  })
  expect(await problems("shipping", { ...shipping, minDays: 20 })).toHaveProperty("maxDays")
  expect(await problems("shipping", { ...shipping, regions: { Narnia: 1 } })).toHaveProperty("regions")
  expect(await problems("shipping", { ...shipping, regions: { Maule: "x" } })).toHaveProperty([
    "regions.Maule",
  ])
  expect(await problems("otra", {})).toHaveProperty("section")
  expect(await problems("seller", null)).toHaveProperty("section")
  expect(await (await call("/api/tienda")).json()).toEqual(noTerms)
})
it("avisa si no hay base de datos", async () => {
  const response = await api(new Request(origin + "/api/tienda"), {} as Bindings)
  expect(response.status).toBe(503)
})
it("valida el RUT con su dígito verificador", () => {
  expect(rutOf("12345678-5")).toBe("12.345.678-5")
  expect(rutOf("6.000.000-k")).toBe(rutOf("6000000K"))
  expect(rutOf("12345678-9")).toBeNull()
  expect(rutOf("hola")).toBeNull()
})
it("lee números de WhatsApp chilenos y extranjeros", () => {
  for (const text of ["912345678", "+56 9 1234 5678", "56912345678"])
    expect(whatsappOf(text)).toBe("56912345678")
  expect(whatsappOf("+54 9 11 1234 5678")).toBe("5491112345678")
  for (const text of ["12345678", "+56 2 1234 5678", "5491112345678", ""])
    expect(whatsappOf(text)).toBeNull()
  expect(phone("56912345678")).toBe("+56 9 1234 5678")
  expect(phone("5491112345678")).toBe("+5491112345678")
  expect(whatsappLink("56912345678", "¿Hola?")).toBe("https://wa.me/56912345678?text=%C2%BFHola%3F")
  expect(whatsappLink("56912345678")).toBe("https://wa.me/56912345678")
})
it("cobra el envío según la región y el subtotal", () => {
  expect(shippingFor(49999, "Maule", { shipping })).toBe(4000)
  expect(shippingFor(49999, "Magallanes", { shipping })).toBe(9000)
  expect(shippingFor(50000, "Magallanes", { shipping })).toBe(0)
  expect(shippingFor(900000, "", { shipping: { ...shipping, freeFrom: null } })).toBe(4000)
  expect(deliveryTime(shipping)).toBe("entre 5 y 15 días hábiles")
  expect(deliveryTime({ ...shipping, minDays: 1, maxDays: 1 })).toBe("1 día hábil")
  expect(deliveryTime({ ...shipping, minDays: 3, maxDays: 3 })).toBe("3 días hábiles")
})
it("arma el mensaje con los datos para transferir", () => {
  const text = transferMessage({ name: "Ana", number: 1001, total: 23990 }, bank)
  for (const part of ["Ana", "pedido 1001", "$23.990", bank.bank, bank.number, bank.rut, "comprobante"])
    expect(text).toContain(part)
})
