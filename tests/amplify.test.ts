// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { PGlite } from "@electric-sql/pglite"
import { validateHostingManifest } from "@aws-amplifygen3/deployment-manifest"
import { afterAll, expect, it, vi } from "vitest"
import { onDemand } from "@/scripts/amplify-db.mjs"
import { manifest } from "@/scripts/amplify-routes.mjs"
import { migrate, protect } from "@/scripts/migrations.mjs"
import { database, viewer } from "@/scripts/server.mjs"
const names = readdirSync("db/migrations").sort()
const files = Object.fromEntries(
  names.map((name) => ["../db/migrations/" + name, readFileSync("db/migrations/" + name, "utf8")]),
)
const db = new PGlite()
afterAll(() => db.close())
/** PGlite tiene una sola conexión: la presta como lo haría un pool. */
const fakePool = () => {
  const run = (sql: string, params?: unknown[]) => (params ? db.query(sql, params) : db.exec(sql))
  const query = async (sql: string, params?: unknown[]) => {
    const result = await run(sql, params)
    return Array.isArray(result) ? result.at(-1) : result
  }
  return { query, connect: async () => ({ query, release: vi.fn() }), end: vi.fn() }
}

it("prepara la base con la primera consulta, una sola vez, y reintenta si falla", async () => {
  vi.spyOn(console, "log").mockImplementation(() => {})
  await db.exec("create role anon; create role authenticated")
  const pool = fakePool()
  const connect = vi.fn().mockRejectedValueOnce(new Error("dormida")).mockResolvedValue(pool)
  const DB = database(onDemand(connect, files))
  expect(connect).not.toHaveBeenCalled()
  const count = () =>
    DB.prepare("select count(*)::int as n from products where id <> ?").bind("x").first()
  await expect(count()).rejects.toThrow("dormida")
  expect(await Promise.all([count(), count()])).toEqual([{ n: 1 }, { n: 1 }])
  expect(connect).toHaveBeenCalledTimes(2)
  const { rows } = await db.query<{ name: string }>("select name from schema_migrations order by name")
  expect(rows.map(({ name }) => name)).toEqual(names)
})
it("cierra el pool si las migraciones fallan", async () => {
  const pool = fakePool()
  const query = onDemand(async () => pool, { "/0009_mala.sql": "select no_existe" }).query
  await expect(query("select 1")).rejects.toThrow(/no_existe/)
  expect(pool.end).toHaveBeenCalled()
})
it("reconoce las migraciones que ya aplicó el servidor de Render", async () => {
  expect(await migrate(db)).toEqual([])
})
it("la API pública de Amplify no puede leer ni con permisos dados por error", async () => {
  await db.exec(
    "create table nueva (id int); insert into nueva values (1); grant select on nueva to anon",
  )
  await protect(db)
  await db.exec("grant select on orders, products, nueva to anon; set role anon")
  try {
    for (const table of ["orders", "products", "nueva"])
      expect((await db.query(`select * from ${table}`)).rows).toEqual([])
  } finally {
    await db.exec("reset role")
  }
  expect((await db.query("select * from nueva")).rows).toHaveLength(1)
})
it("Amplify no encuentra migraciones propias: rechazaría el nombre de las nuestras", () => {
  expect(existsSync("migrations")).toBe(false)
})
it("entrega cada dirección desde donde corresponde", () => {
  expect(() => validateHostingManifest(manifest)).not.toThrow()
  const kind = (path: string) =>
    manifest.routes.find(({ source }) => new RegExp(source).test(path))!.target.kind
  for (const path of ["/", "/admin/", "/avance", "/api/catalog", "/api/x.json", "/fotos/a.webp"])
    expect(kind(path)).toBe("compute")
  for (const path of ["/_next/static/a.js", "/images/a.webp", "/premium-max.svg", "/index.txt"])
    expect(kind(path)).toBe("static")
})
it("reconoce la dirección pública de la tienda detrás de Amplify", () => {
  const seen = (headers: Record<string, string>) => viewer({ headers }).headers
  expect(seen({ host: "interno:3000", "x-forwarded-host": "tienda.example, otra" })).toMatchObject({
    host: "tienda.example",
    "x-forwarded-proto": "https",
  })
  expect(seen({ host: "localhost:8085" })["x-forwarded-proto"]).toBeUndefined()
})
