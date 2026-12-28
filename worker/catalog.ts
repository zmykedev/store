import { z } from "zod"
import { ALL, FAVORITES, MAX, plain, type CatalogItem } from "../lib/store.ts"
import type { Bindings } from "./api"
import { problem, reply } from "./reply.ts"

const MAX_PHOTOS = 10
export const MAX_PHOTO_BYTES = 2_000_000

/** Productos visibles. El stock se informa solo hasta el máximo que se puede llevar. */
export async function readCatalog(db: Bindings["DB"]) {
  const { results } = await db
    .prepare(
      `select p.id, p.name, c.name as category, p.description, p.details,
        coalesce((select json_agg('/fotos/' || f.id order by f.position, f.created_at)
          from photos f where f.product_id = p.id), '[]') as photos,
        (select json_agg(json_build_object('name', v.name, 'price', v.price,
          'stock', case when v.stock > ${MAX} then ${MAX} else v.stock end) order by v.position)
          from variants v where v.product_id = p.id) as variants
      from products p join categories c on c.id = p.category_id
      where p.visible and exists (select 1 from variants v where v.product_id = p.id)
      order by p.position, p.created_at`,
    )
    .bind()
    .all<CatalogItem>()
  return results
}

/** La dirección de una foto nunca cambia de contenido: el navegador la guarda para siempre. */
export async function photo(env: Bindings, id: string) {
  if (!z.uuid().safeParse(id).success) return problem(404)
  const found = await env.DB.prepare("select type, data from photos where id = ?")
    .bind(id)
    .first<{ type: string; data: Uint8Array<ArrayBuffer> }>()
  if (!found) return problem(404)
  return new Response(found.data, {
    headers: {
      "Content-Type": found.type,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  })
}

const text = (max: number, empty: string) =>
  z.string().trim().min(1, empty).max(max, `Usa como máximo ${max} caracteres en cada campo.`)
const optional = z.string().trim().max(4000, "Usa como máximo 4000 caracteres en cada texto.")
const pesos = "Escribe los precios y costos en pesos, sin decimales."
const days = z
  .int("Escribe los días como un número entero.")
  .min(0, "Los días no pueden ser negativos.")
  .max(365, "El plazo no puede superar 365 días.")
  .nullable()
const supplier = z
  .object({
    url: z
      .string()
      .trim()
      .max(2000, "El enlace del proveedor es demasiado largo.")
      .regex(/^https:\/\/\S+$/, "El enlace del proveedor debe empezar con https://"),
    cost: z
      .int("Falta el costo del proveedor. Escríbelo en pesos, sin decimales.")
      .min(0, pesos)
      .max(1e8, pesos),
    minDays: days,
    maxDays: days,
  })
  .refine(
    ({ minDays, maxDays }) => minDays === null || maxDays === null || minDays <= maxDays,
    "El plazo mínimo del proveedor no puede ser mayor que el máximo.",
  )
const variant = z.object({
  id: z.uuid().optional(),
  name: text(120, "Cada variante necesita un nombre."),
  price: z
    .int("Cada variante necesita un precio en pesos, sin decimales.")
    .min(1, "El precio debe ser mayor que cero.")
    .max(1e8, pesos),
  /** Sin este dato, el stock guardado no cambia: un pedido pudo descontarlo mientras se editaba. */
  stock: z
    .int("Escribe el stock como un número entero.")
    .min(0, "El stock no puede ser negativo.")
    .max(1e6, "El stock es demasiado alto.")
    .nullable()
    .optional(),
  supplier: supplier.nullable(),
})
const product = z.object({
  id: z.string().optional(),
  name: text(120, "Escribe el nombre del producto."),
  category: z.string().min(1, "Elige una categoría."),
  description: optional,
  details: optional,
  visible: z.boolean(),
  variants: z
    .array(variant)
    .min(1, "Agrega al menos una variante con su precio.")
    .max(100, "Un producto puede tener hasta 100 variantes.")
    .refine(
      (list) => new Set(list.map((v) => v.name)).size === list.length,
      "Dos variantes no pueden tener el mismo nombre.",
    ),
})
const reserved = [ALL, FAVORITES].map(plain)
const category = z.object({
  id: z.string().optional(),
  name: text(40, "Escribe el nombre de la categoría.").refine(
    (name) => !reserved.includes(plain(name)),
    "La tienda ya usa ese nombre. Elige otro.",
  ),
})

/** Identificador para la dirección, a partir del nombre: "Vaso térmico" es "vaso-termico". */
async function newId(db: Bindings["DB"], table: "products" | "categories", name: string) {
  const base =
    plain(name)
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "nuevo"
  const { results } = await db.prepare(`select id from ${table}`).bind().all<{ id: string }>()
  const used = new Set(results.map((row) => row.id))
  let id = base
  for (let n = 2; used.has(id); n++) id = base + "-" + n
  return id
}

async function saveCategory(db: Bindings["DB"], data: z.infer<typeof category>) {
  const { results } = await db
    .prepare("select id, name from categories")
    .bind()
    .all<{ id: string; name: string }>()
  if (results.some((c) => c.id !== data.id && plain(c.name) === plain(data.name)))
    return problem(409, "Ya existe una categoría con ese nombre.")
  if (data.id === undefined) {
    const id = await newId(db, "categories", data.name)
    await db.prepare("insert into categories (id, name) values (?, ?)").bind(id, data.name).run()
    return reply({ id })
  }
  if (!results.some((c) => c.id === data.id)) return problem(404)
  await db.prepare("update categories set name = ? where id = ?").bind(data.name, data.id).run()
  return reply({ id: data.id })
}

async function saveProduct(db: Bindings["DB"], data: z.infer<typeof product>) {
  const known = await db
    .prepare("select 1 as ok from categories where id = ?")
    .bind(data.category)
    .first()
  if (!known) return problem(400, "Elige una categoría.")
  const id = data.id ?? (await newId(db, "products", data.name))
  const old = new Set<string>()
  if (data.id !== undefined) {
    if (!(await db.prepare("select 1 as ok from products where id = ?").bind(id).first()))
      return problem(404)
    const { results } = await db
      .prepare("select id from variants where product_id = ?")
      .bind(id)
      .all<{ id: string }>()
    for (const row of results) old.add(row.id)
  }
  if (data.variants.some((v) => v.id !== undefined && !old.has(v.id)))
    return problem(409, "El producto cambió en otra ventana. Vuelve a abrirlo y repite el cambio.")
  const variants = data.variants.map((v) => ({ ...v, id: v.id ?? crypto.randomUUID() }))
  const kept = new Set(variants.map((v) => v.id))
  const fields = [data.name, data.category, data.description, data.details, data.visible, id]
  await db.batch([
    data.id === undefined
      ? db
          .prepare(
            `insert into products (name, category_id, description, details, visible, id, position)
            values (?, ?, ?, ?, ?, ?, (select coalesce(max(position), 0) + 1 from products))`,
          )
          .bind(...fields)
      : db
          .prepare(
            "update products set name = ?, category_id = ?, description = ?, details = ?, visible = ? where id = ?",
          )
          .bind(...fields),
    ...[...old]
      .filter((v) => !kept.has(v))
      .map((v) => db.prepare("delete from variants where id = ?").bind(v)),
    db
      .prepare(
        "delete from variant_suppliers where variant_id in (select id from variants where product_id = ?)",
      )
      .bind(id),
    ...variants.flatMap((v, position) => [
      old.has(v.id)
        ? db
            .prepare("update variants set name = ?, price = ?, position = ? where id = ?")
            .bind(v.name, v.price, position, v.id)
        : db
            .prepare(
              "insert into variants (name, price, position, id, product_id) values (?, ?, ?, ?, ?)",
            )
            .bind(v.name, v.price, position, v.id, id),
      ...(v.stock === undefined
        ? []
        : [db.prepare("update variants set stock = ? where id = ?").bind(v.stock, v.id)]),
      ...(v.supplier
        ? [
            db
              .prepare(
                "insert into variant_suppliers (variant_id, url, cost, min_days, max_days) values (?, ?, ?, ?, ?)",
              )
              .bind(v.id, v.supplier.url, v.supplier.cost, v.supplier.minDays, v.supplier.maxDays),
          ]
        : []),
    ]),
  ])
  return reply({ id })
}

/** El tipo se decide por el contenido: lo que declara el navegador se puede falsificar. */
function typeOf(data: Uint8Array) {
  const starts = (at: number, ...codes: number[]) => codes.every((code, i) => data[at + i] === code)
  if (starts(0, 0xff, 0xd8, 0xff)) return "image/jpeg"
  if (starts(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png"
  if (starts(0, 0x52, 0x49, 0x46, 0x46) && starts(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp"
}
async function savePhoto(db: Bindings["DB"], request: Request, productId: string) {
  const data = new Uint8Array(await request.arrayBuffer())
  if (data.length > MAX_PHOTO_BYTES) return problem(413, "La foto es demasiado pesada.")
  const type = typeOf(data)
  if (!type) return problem(415, "Usa una foto JPG, PNG o WebP.")
  const found = await db
    .prepare(
      `select (select count(*)::int from photos where product_id = p.id) as count,
        (select coalesce(max(position), 0) + 1 from photos where product_id = p.id) as next
      from products p where p.id = ?`,
    )
    .bind(productId)
    .first<{ count: number; next: number }>()
  if (!found) return problem(404)
  if (found.count >= MAX_PHOTOS)
    return problem(409, `Un producto puede tener hasta ${MAX_PHOTOS} fotos.`)
  const id = crypto.randomUUID()
  await db
    .prepare("insert into photos (id, product_id, type, data, position) values (?, ?, ?, ?, ?)")
    .bind(id, productId, type, data, found.next)
    .run()
  return reply({ id })
}

const readAdmin = async (db: Bindings["DB"]) => {
  const [categories, products] = await Promise.all([
    db.prepare("select id, name from categories order by name").bind().all(),
    db
      .prepare(
        `select p.id, p.name, p.category_id as category, p.description, p.details, p.visible,
          coalesce((select json_agg(f.id order by f.position, f.created_at)
            from photos f where f.product_id = p.id), '[]') as photos,
          coalesce((select json_agg(json_build_object('id', v.id, 'name', v.name, 'price', v.price,
            'stock', v.stock, 'supplier', case when s.variant_id is not null then
              json_build_object('url', s.url, 'cost', s.cost, 'minDays', s.min_days, 'maxDays', s.max_days)
            end) order by v.position)
            from variants v left join variant_suppliers s on s.variant_id = v.id
            where v.product_id = p.id), '[]') as variants
        from products p order by p.position, p.created_at`,
      )
      .bind()
      .all(),
  ])
  return reply({ categories: categories.results, products: products.results })
}

/** Rutas de /api/admin para el catálogo. worker/admin.ts ya comprobó la sesión. */
export async function catalogAdmin(request: Request, env: Bindings, url: URL) {
  const path = url.pathname.replace(/\/$/, "").slice("/api/admin/".length)
  const { method } = request
  if (method === "GET") return path === "catalog" ? readAdmin(env.DB) : problem(404)
  if (request.headers.get("origin") !== url.origin) return problem(403)
  if (method === "POST" && path === "photos")
    return savePhoto(env.DB, request, url.searchParams.get("product") ?? "")
  const [, photoId, action] = /^photos\/([a-f0-9-]{36})(\/first)?$/.exec(path) ?? []
  if (photoId) {
    if (method === "DELETE" && !action)
      await env.DB.prepare("delete from photos where id = ?").bind(photoId).run()
    else if (method === "POST" && action)
      await env.DB.prepare(
        `update photos p set position =
          (select min(position) - 1 from photos o where o.product_id = p.product_id) where id = ?`,
      )
        .bind(photoId)
        .run()
    else return problem(405)
    return reply({})
  }
  if (method !== "POST") return problem(405)
  if (!request.headers.get("content-type")?.startsWith("application/json")) return problem(415)
  if (path === "categories") {
    const given = category.safeParse(await request.json())
    return given.success ? saveCategory(env.DB, given.data) : problem(400, given.error.issues[0].message)
  }
  if (path === "products") {
    const given = product.safeParse(await request.json())
    return given.success ? saveProduct(env.DB, given.data) : problem(400, given.error.issues[0].message)
  }
  return problem(404)
}
