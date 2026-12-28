// @vitest-environment node
import { PGlite } from "@electric-sql/pglite"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import type { CatalogItem } from "@/lib/store"
import { migrate } from "@/scripts/migrations.mjs"
import { database } from "@/scripts/server.mjs"
import { api, type Bindings } from "@/worker/api"
import { MAX_PHOTO_BYTES } from "@/worker/catalog"
const db = new PGlite()
const origin = "https://tienda.example"
const env = {
  DB: database(db),
  ADMIN_EMAIL: "yo@tienda.cl",
  ADMIN_PASSWORD: "una-clave-larga",
} as unknown as Bindings
let session = ""
const send = (path: string, method = "GET", data?: unknown, headers: Record<string, string> = {}) =>
  api(
    new Request(origin + path, {
      method,
      headers: { origin, cookie: session, "Content-Type": "application/json", ...headers },
      body:
        data instanceof Uint8Array
          ? new Uint8Array(data)
          : data === undefined
            ? undefined
            : JSON.stringify(data),
    }),
    env,
  )
const admin = (path: string, method?: string, data?: unknown, headers?: Record<string, string>) =>
  send("/api/admin/" + path, method, data, headers)
beforeAll(async () => {
  await migrate(db)
  const good = { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD }
  session = (await admin("login", "POST", good)).headers.get("set-cookie")!.split(";")[0]
})
beforeEach(() => db.exec("delete from products; delete from categories"))
afterAll(() => db.close())

const supplier = { url: "https://proveedor.example/1", cost: 9000, minDays: 15, maxDays: 25 }
const cup = {
  name: "Vaso Térmico Ñandú",
  category: "hogar",
  description: "Para el día.",
  details: "900 ml",
  visible: true,
  variants: [
    { name: "Verde", price: 15990, stock: 20, supplier },
    { name: "Negro", price: 17990, stock: null, supplier: null },
  ],
}
type Saved = {
  id: string
  variants: { id: string; name: string; stock: number | null }[]
  photos: string[]
}
const saved = async () => ((await (await admin("catalog")).json()) as { products: Saved[] }).products
const shop = async () => (await (await send("/api/catalog")).json()) as CatalogItem[]
const create = async (data: object = cup) => {
  await admin("categories", "POST", { name: "Hogar" })
  return admin("products", "POST", data)
}
const png = (size = 20) => {
  const data = new Uint8Array(size)
  data.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return data
}

it("sin sesión no se puede ver ni cambiar nada", async () => {
  const visitor = { cookie: "" }
  for (const [path, method] of [
    ["catalog", "GET"],
    ["products", "POST"],
    ["categories", "POST"],
    ["photos?product=x", "POST"],
    ["photos/" + crypto.randomUUID(), "DELETE"],
  ])
    expect((await admin(path, method, method === "GET" ? undefined : {}, visitor)).status, path).toBe(
      401,
    )
  const other = { origin: "https://otra.example" }
  expect((await admin("products", "POST", cup, other)).status).toBe(403)
  expect((await admin("products", "POST", cup, { "Content-Type": "text/plain" })).status).toBe(415)
  expect((await admin("otra")).status).toBe(404)
  expect((await admin("otra", "POST", {})).status).toBe(404)
  expect((await admin("products", "DELETE")).status).toBe(405)
})
it("crea un producto y lo muestra en la tienda sin los datos del proveedor", async () => {
  expect(await (await create()).json()).toEqual({ id: "vaso-termico-nandu" })
  const response = await send("/api/catalog", "GET", undefined, { cookie: "" })
  const body = await response.text()
  expect(JSON.parse(body)).toEqual([
    {
      id: "vaso-termico-nandu",
      name: cup.name,
      category: "Hogar",
      description: cup.description,
      details: cup.details,
      photos: [],
      variants: [
        { name: "Verde", price: 15990, stock: 8 },
        { name: "Negro", price: 17990, stock: null },
      ],
    },
  ])
  expect(body).not.toContain("proveedor")
  expect(await (await create()).json()).toEqual({ id: "vaso-termico-nandu-2" })
  expect((await shop()).map((p) => p.id)).toEqual(["vaso-termico-nandu", "vaso-termico-nandu-2"])
})
it("edita, reordena y oculta sin cambiar el identificador de las variantes", async () => {
  await create()
  const [product] = await saved()
  const [green, black] = product.variants
  const edit = (variants: object[], visible = true) =>
    admin("products", "POST", { ...cup, id: product.id, visible, variants })
  // Los nombres se intercambian y el stock de una no se envía.
  await db.exec("update variants set stock = 19 where name = 'Verde'")
  const response = await edit([
    { id: black.id, name: "Verde", price: 1000, supplier: null },
    { id: green.id, name: "Negro", price: 2000, supplier: null },
    { name: "Azul", price: 3000, stock: 0, supplier: null },
  ])
  expect(response.status).toBe(200)
  const [{ variants }] = await saved()
  expect(variants).toMatchObject([
    { id: black.id, name: "Verde", stock: null, supplier: null },
    { id: green.id, name: "Negro", stock: 19, supplier: null },
    { name: "Azul", stock: 0 },
  ])
  await edit([{ id: green.id, name: "Negro", price: 2000, supplier: null }], false)
  expect((await saved())[0].variants.map((v) => v.id)).toEqual([green.id])
  expect(await shop()).toEqual([])
  expect((await edit([{ id: black.id, name: "Verde", price: 1000, supplier: null }])).status).toBe(409)
  expect((await admin("products", "POST", { ...cup, id: "no-existe" })).status).toBe(404)
})
it.each([
  [{ name: " " }, /nombre del producto/],
  [{ category: "" }, /categoría/],
  [{ category: "no-existe" }, /categoría/],
  [{ variants: [] }, /al menos una variante/],
  [{ variants: [cup.variants[0], cup.variants[0]] }, /mismo nombre/],
  [{ variants: [{ ...cup.variants[0], price: null }] }, /precio/],
  [{ variants: [{ ...cup.variants[0], price: 0 }] }, /mayor que cero/],
  [{ variants: [{ ...cup.variants[0], stock: "muchos" }] }, /stock/],
  [{ variants: [{ ...cup.variants[0], stock: -1 }] }, /negativo/],
  [{ variants: [{ ...cup.variants[0], supplier: { ...supplier, url: "javascript:x" } }] }, /https/],
  [{ variants: [{ ...cup.variants[0], supplier: { ...supplier, cost: null } }] }, /costo/],
  [{ variants: [{ ...cup.variants[0], supplier: { ...supplier, minDays: 30 } }] }, /plazo mínimo/],
])("explica qué corregir: %o", async (part, message) => {
  const response = await create({ ...cup, ...part })
  expect(response.status).toBe(400)
  expect(((await response.json()) as { message: string }).message).toMatch(message)
  expect(await saved()).toEqual([])
})
it("crea y renombra categorías sin repetirlas", async () => {
  const save = (data: object) => admin("categories", "POST", data)
  expect(await (await save({ name: " Deportes " })).json()).toEqual({ id: "deportes" })
  expect((await save({ name: "DEPORTES" })).status).toBe(409)
  expect((await save({ id: "deportes", name: "Déportes" })).status).toBe(200)
  expect((await save({ id: "otra", name: "Otra" })).status).toBe(404)
  for (const name of ["", "todo", "Favoritos"]) expect((await save({ name })).status, name).toBe(400)
  expect(await (await admin("catalog")).json()).toMatchObject({
    categories: [{ id: "deportes", name: "Déportes" }],
  })
})
it("guarda, ordena, entrega y borra las fotos", async () => {
  await create()
  const upload = async (data = png()) =>
    ((await (await admin("photos?product=vaso-termico-nandu", "POST", data)).json()) as { id: string })
      .id
  const [first, second] = [await upload(), await upload(png(30))]
  expect((await shop())[0].photos).toEqual(["/fotos/" + first, "/fotos/" + second])
  expect((await admin("photos/" + second + "/first", "POST", {})).status).toBe(200)
  expect((await saved())[0].photos).toEqual([second, first])
  const image = await send("/fotos/" + second, "GET", undefined, { cookie: "" })
  expect(image.headers.get("content-type")).toBe("image/png")
  expect(image.headers.get("cache-control")).toContain("immutable")
  expect(new Uint8Array(await image.arrayBuffer())).toEqual(png(30))
  expect((await admin("photos/" + second, "DELETE")).status).toBe(200)
  expect((await admin("photos/" + first, "POST", {})).status).toBe(405)
  expect((await send("/fotos/" + second)).status).toBe(404)
  expect((await send("/fotos/no")).status).toBe(404)
})
it("rechaza archivos que no son fotos, muy pesados o de más", async () => {
  await create()
  const upload = async (data: Uint8Array, product = "vaso-termico-nandu") =>
    (await admin("photos?product=" + product, "POST", data, { "Content-Type": "image/png" })).status
  expect(await upload(new TextEncoder().encode("<svg onload=alert(1)>"))).toBe(415)
  expect(await upload(png(MAX_PHOTO_BYTES + 1))).toBe(413)
  expect(await upload(png(), "no-existe")).toBe(404)
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0])
  const webp = new TextEncoder().encode("RIFF0000WEBP")
  for (const data of [jpeg, webp, ...Array(8).fill(png())]) expect(await upload(data)).toBe(200)
  expect(await upload(png())).toBe(409)
})
it("sin base de datos responde que no está disponible", async () => {
  const get = (path: string) => api(new Request(origin + path), {} as Bindings)
  expect((await get("/api/catalog")).status).toBe(503)
  expect((await get("/fotos/x")).status).toBe(503)
})
