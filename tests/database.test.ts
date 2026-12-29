// @vitest-environment node
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { PGlite } from "@electric-sql/pglite"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { migrate } from "@/scripts/migrations.mjs"
import { database } from "@/scripts/server.mjs"
import { PACK_PRICE, SINGLE_PRICE, packSizes, singleSizes } from "@/lib/pack"
const db = new PGlite()
const files = readdirSync("db/migrations").sort()
const rows = async (sql: string) => (await db.query<Record<string, unknown>>(sql)).rows
beforeAll(async () => {
  expect(await migrate(db)).toEqual(files)
  await db.exec(`
    insert into categories values ('hogar', 'Hogar');
    insert into products (id, category_id, name) values ('cortador', 'hogar', 'Cortador');
    insert into variants (product_id, name, price) values ('cortador', 'Única', 19990);
    insert into variant_suppliers (variant_id, url, cost)
      select id, 'https://es.aliexpress.com/item/1.html', 11781 from variants where product_id = 'cortador';
    insert into orders (customer_name, phone, region, comuna, address, subtotal, shipping)
      values ('Ana', '+56900000000', 'Maule', 'Talca', 'Calle 1', 19990, 3990);
    insert into order_items (order_id, variant_id, product_name, variant_name, price, quantity)
      select o.id, v.id, 'Cortador', 'Única', 19990, 1 from orders o, variants v where v.product_id = 'cortador';
    insert into purchases (order_id, supplier_order) select id, '8100' from orders;
  `)
})
afterAll(() => db.close())
it("aplica cada migración una sola vez", async () => {
  expect(await migrate(db)).toEqual([])
})
it("si una migración falla, no deja cambios a medias", async () => {
  const folder = mkdtempSync(join(tmpdir(), "migraciones-"))
  try {
    writeFileSync(join(folder, "0009_mala.sql"), "create table a_medias (id int); select no_existe;")
    await expect(migrate(db, folder)).rejects.toThrow(/no_existe/)
    expect(await rows("select to_regclass('a_medias') as tabla")).toEqual([{ tabla: null }])
    expect(await rows("select name from schema_migrations order by name")).toEqual(
      files.map((name) => ({ name })),
    )
  } finally {
    rmSync(folder, { recursive: true })
  }
})
it("adapta los parámetros y los resultados", async () => {
  const DB = database(db)
  const find = DB.prepare("select id from products where id = ? and name = ?")
  expect(await find.bind("cortador", "Cortador").first()).toEqual({ id: "cortador" })
  expect(await find.bind("cortador", "Otro").first()).toBeNull()
  expect(await find.bind("cortador", "Cortador").all()).toEqual({ results: [{ id: "cortador" }] })
})
it("numera los pedidos, calcula el total y los crea sin confirmar", async () => {
  expect(await rows("select number, status, total from orders")).toEqual([
    { number: 1001, status: "new", total: 23980 },
  ])
  expect(await rows("select visible from products where id = 'cortador'")).toEqual([{ visible: false }])
})
it("pasa las zapatillas de agua a la base con los nombres y precios de su página", async () => {
  const variants = await rows(
    "select name, price, stock from variants where product_id = 'pack-zapatillas-agua' order by position",
  )
  expect(variants).toEqual([
    ...singleSizes.map((name) => ({ name, price: SINGLE_PRICE, stock: null })),
    ...packSizes.map((name) => ({ name, price: PACK_PRICE, stock: null })),
  ])
})
it("guarda varias consultas juntas o ninguna, y permite intercambiar nombres", async () => {
  const DB = database(db)
  const rename = (from: string, to: string) =>
    DB.prepare(
      "update variants set name = ? where product_id = 'pack-zapatillas-agua' and name = ?",
    ).bind(to, from)
  const [a, b] = singleSizes
  const first = async () =>
    (
      await rows(
        "select name from variants where product_id = 'pack-zapatillas-agua' order by position limit 2",
      )
    ).map((row) => row.name)
  await expect(DB.batch([rename(a, "otro"), rename(b, "otro")])).rejects.toThrow(/unique/)
  expect(await first()).toEqual([a, b])
  await DB.batch([rename(a, "x"), rename(b, a), rename("x", b)])
  expect(await first()).toEqual([b, a])
})
it("usa una sola conexión para la transacción y la devuelve", async () => {
  const client = {
    query: vi.fn(async (sql: string) => {
      if (sql === "mala") throw new Error("falla")
      return { rows: [{ sql }] }
    }),
    release: vi.fn(),
  }
  const DB = database({ connect: async () => client } as never)
  const batch = (sql: string) => DB.batch([DB.prepare(sql).bind()])
  expect(await batch("select 1")).toEqual([{ results: [{ sql: "select 1" }] }])
  await expect(batch("mala")).rejects.toThrow("falla")
  expect(client.query.mock.calls.map(([sql]) => sql)).toEqual([
    "begin",
    "select 1",
    "commit",
    "begin",
    "mala",
    "rollback",
  ])
  expect(client.release).toHaveBeenCalledTimes(2)
})
it("rechaza estados, precios y enlaces inválidos", async () => {
  for (const sql of [
    "update orders set status = 'otro'",
    "update orders set phone = ' '",
    "update variants set price = 0",
    "update order_items set quantity = 0",
    "update variant_suppliers set url = 'javascript:alert(1)'",
    "update variant_suppliers set min_days = 20, max_days = 10",
  ])
    await expect(db.exec(sql), sql).rejects.toThrow(/check constraint/)
})
it("conserva el detalle del pedido si se borra el producto", async () => {
  await db.exec("delete from products where id = 'cortador'")
  expect(await rows("select product_name, price, variant_id from order_items")).toEqual([
    { product_name: "Cortador", price: 19990, variant_id: null },
  ])
  expect(await rows("select * from variant_suppliers")).toEqual([])
})
