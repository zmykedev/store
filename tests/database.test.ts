// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { PGlite } from "@electric-sql/pglite"
import { afterAll, beforeAll, expect, it } from "vitest"
import { migrate } from "@/scripts/migrations.mjs"
import { database } from "@/scripts/server.mjs"
const db = new PGlite()
const rows = async (sql: string) => (await db.query<Record<string, unknown>>(sql)).rows
beforeAll(async () => {
  expect(await migrate(db)).toEqual(["0001_base.sql", "0003_store_settings.sql"])
  await db.exec(`
    insert into categories values ('hogar', 'Hogar');
    insert into products (id, category_id, name) values ('cortador', 'hogar', 'Cortador');
    insert into variants (product_id, name, price) values ('cortador', 'Única', 19990);
    insert into variant_suppliers (variant_id, url, cost)
      select id, 'https://es.aliexpress.com/item/1.html', 11781 from variants;
    insert into orders (customer_name, phone, region, comuna, address, subtotal, shipping)
      values ('Ana', '+56900000000', 'Maule', 'Talca', 'Calle 1', 19990, 3990);
    insert into order_items (order_id, variant_id, product_name, variant_name, price, quantity)
      select o.id, v.id, 'Cortador', 'Única', 19990, 1 from orders o, variants v;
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
    writeFileSync(join(folder, "0002_mala.sql"), "create table a_medias (id int); select no_existe;")
    await expect(migrate(db, folder)).rejects.toThrow(/no_existe/)
    expect(await rows("select to_regclass('a_medias') as tabla")).toEqual([{ tabla: null }])
    expect(await rows("select name from schema_migrations")).toEqual([
      { name: "0001_base.sql" },
      { name: "0003_store_settings.sql" },
    ])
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
  expect(await rows("select visible from products")).toEqual([{ visible: false }])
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
