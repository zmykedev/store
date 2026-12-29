// @vitest-environment node
import { PGlite } from "@electric-sql/pglite"
import { afterAll, beforeAll, expect, it } from "vitest"
import { TABLES, restore } from "@/scripts/backup.mjs"
import { migrate } from "@/scripts/migrations.mjs"
import { database } from "@/scripts/server.mjs"
import { api, type Bindings } from "@/worker/api"
const [db, copy] = [new PGlite(), new PGlite()]
const origin = "https://tienda.example"
const env = {
  DB: database(db),
  ADMIN_EMAIL: "yo@tienda.cl",
  ADMIN_PASSWORD: "una-clave-larga",
} as unknown as Bindings
let cookie = ""
const get = (path: string, headers: Record<string, string> = { cookie }) =>
  api(new Request(origin + "/api/admin/backup" + path, { headers }), env)
const download = async () => {
  const lines = [await (await get("")).text()]
  for (let after = ""; ;) {
    const photos = (await (await get("/photos" + (after && "?after=" + after))).json()) as {
      id: string
    }[]
    if (!photos.length) return lines.join("\n") + "\n"
    lines.push(JSON.stringify(photos))
    after = photos.at(-1)!.id
  }
}
const everything = async (source: PGlite) => {
  const all: Record<string, unknown[]> = {}
  for (const table of [...TABLES, "photos"])
    all[table] = (await source.query(`select t::text from ${table} t order by 1`)).rows
  return all
}
beforeAll(async () => {
  await Promise.all([migrate(db), migrate(copy)])
  const login = await api(
    new Request(origin + "/api/admin/login", {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD }),
    }),
    env,
  )
  cookie = login.headers.get("set-cookie")!.split(";")[0]
  await db.exec(`
    insert into categories values ('hogar', 'Hogar');
    insert into products (id, category_id, name, description) values ('vaso', 'hogar', 'Vaso “Ñandú”', E'Uno\\nDos');
    insert into variants (product_id, name, price, stock) values ('vaso', 'Verde', 15990, 3);
    insert into variant_suppliers (variant_id, url, cost) select id, 'https://proveedor.example/1', 9000 from variants where product_id = 'vaso';
    insert into photos (product_id, type, data) select 'vaso', 'image/png', '\\x89504e4700ff'::bytea from generate_series(1, 7);
    insert into orders (customer_name, phone, region, comuna, address, subtotal, shipping)
      select 'Ana', '+56900000000', 'Maule', 'Talca', 'Calle 1', 15990, 3990 from generate_series(1, 3);
    delete from orders where number = 1002;
    insert into order_items (order_id, variant_id, product_name, variant_name, price, quantity)
      select o.id, v.id, 'Vaso', 'Verde', 15990, 1 from orders o, variants v where v.product_id = 'vaso';
    insert into purchases (order_id, supplier_order) select id, '8100' from orders;
    insert into store_settings (section, value) values ('whatsapp', '{"number": "56900000000"}');
  `)
})
afterAll(() => Promise.all([db.close(), copy.close()]))

it("incluye todas las tablas, salvo las que no hace falta recuperar", async () => {
  const { rows } = await db.query<{ name: string }>(
    "select table_name as name from information_schema.tables where table_schema = 'public'",
  )
  // Al agregar una tabla, decide si va en TABLES o en esta lista.
  const skipped = ["admin_sessions", "login_failures", "sandbox_orders", "schema_migrations"]
  expect(rows.map((row) => row.name).sort()).toEqual([...TABLES, "photos", ...skipped].sort())
})
it("restaura en otra base exactamente lo que se descargó y sigue la numeración", async () => {
  const text = await download()
  expect(text.trim().split("\n")).toHaveLength(3)
  expect(await restore(copy, text)).toMatchObject({ products: 2, orders: 2, photos: 7 })
  expect(await everything(copy)).toEqual(await everything(db))
  await expect(restore(copy, text)).rejects.toThrow(/ya tiene pedidos/)
  const { rows } = await copy.query(
    `insert into orders (customer_name, phone, region, comuna, address, subtotal, shipping)
     values ('Eva', '+56900000001', 'Maule', 'Talca', 'Calle 2', 1, 0) returning number`,
  )
  expect(rows).toEqual([{ number: 1004 }])
})
it("no cambia nada si el archivo está dañado", async () => {
  await copy.exec("delete from orders")
  const before = await everything(copy)
  await expect(restore(copy, "{}")).rejects.toThrow(/no es un respaldo/)
  const { tables } = JSON.parse((await download()).split("\n")[0]) as { tables: Record<string, unknown> }
  await expect(restore(copy, JSON.stringify({ tables: { ...tables, products: [] } }))).rejects.toThrow()
  expect(await everything(copy)).toEqual(before)
})
it("solo lo entrega con una sesión", async () => {
  for (const path of ["", "/photos"]) expect((await get(path, {})).status).toBe(401)
  expect((await get("/otra")).status).toBe(404)
  expect((await get("/photos?after=' or 1=1")).status).toBe(400)
  const request = new Request(origin + "/api/admin/backup", {
    method: "POST",
    headers: { cookie, origin },
  })
  expect((await api(request, env)).status).toBe(405)
})
