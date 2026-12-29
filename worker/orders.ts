import type { Bindings } from "./api"
import { reply } from "./reply.ts"
import { readSettings, readTerms, transferMessage } from "./settings.ts"
import {
  type Customer,
  type Item,
  type Order,
  type Purchase,
  type Stage,
  checkCustomer,
  mobile,
  nextStages,
  orderText,
  stages,
} from "../lib/order.ts"
import { type Line, MAX, lineKey } from "../lib/store.ts"
import { shippingFor, whatsappLink } from "../lib/terms.ts"

const PAGE = 50
const problem = (status: number, detail: object = {}) => reply({ error: status, ...detail }, status)
const isUuid = (v: unknown): v is string =>
  typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v)

/** Revisa solo la forma: qué existe y cuánto cuesta lo dice la base. */
function linesOf(value: unknown): Line[] | null {
  if (!Array.isArray(value) || !value.length || value.length > 25) return null
  const lines: Line[] = []
  for (const row of value as Partial<Line>[]) {
    if (typeof row?.id !== "string" || typeof row.size !== "string") return null
    const { id, size, quantity } = row
    if (!Number.isInteger(quantity) || quantity! < 1 || quantity! > MAX) return null
    lines.push({ id, size, quantity: quantity! })
  }
  return new Set(lines.map(lineKey)).size === lines.length ? lines : null
}
function customerOf(value: unknown): Customer | null {
  if (!value || typeof value !== "object") return null
  const given = value as Record<string, unknown>
  const clean = (key: string) => {
    const text = given[key]
    return typeof text === "string" ? text.replace(/\s+/g, " ").trim() : ""
  }
  const customer = {
    name: clean("name"),
    phone: clean("phone"),
    region: clean("region"),
    comuna: clean("comuna"),
    address: clean("address"),
    extra: clean("extra"),
    delivery: clean("delivery") as Customer["delivery"],
  }
  if (Object.keys(checkCustomer(customer)).length) return null
  return { ...customer, phone: mobile(customer.phone)! }
}

const columns = `o.number, o.status, o.created_at as "createdAt", o.customer_name as name, o.phone, o.region,
  o.comuna, o.address, o.address_extra as extra, o.delivery, o.subtotal, o.shipping, o.total,
  (select coalesce(json_agg(json_build_object('product', i.product_name, 'variant', i.variant_name,
     'price', i.price, 'quantity', i.quantity) order by i.product_name, i.variant_name), '[]')
   from order_items i where i.order_id = o.id) as items`
export type SavedOrder = Order & { status: Stage; createdAt: string }
// Solo para el dueño: de dónde se compra cada producto y las compras ya anotadas. Nunca va en la respuesta al cliente.
const privateColumns = `(select coalesce(json_agg(json_build_object('product', i.product_name, 'variant', i.variant_name,
     'quantity', i.quantity, 'url', s.url, 'cost', s.cost) order by i.product_name, i.variant_name), '[]')
   from order_items i left join variant_suppliers s on s.variant_id = i.variant_id where i.order_id = o.id) as supplies,
  (select coalesce(json_agg(json_build_object('supplierOrder', p.supplier_order, 'tracking', p.tracking,
     'cost', p.cost) order by p.created_at, p.id), '[]')
   from purchases p where p.order_id = o.id) as purchases`
type AdminOrder = SavedOrder & { purchases: Purchase[] }

// Lo pedido, con el precio y la disponibilidad que tiene la base en este momento.
const priced = `wanted as (select * from jsonb_to_recordset(?::text::jsonb) as w(id text, size text, quantity integer)),
  priced as (
    select v.id as variant_id, p.id, p.name as product, v.name as variant, v.price, w.quantity
    from wanted w
    join products p on p.id = w.id and p.visible
    join variants v on v.product_id = p.id and v.name = w.size and (v.stock is null or v.stock >= w.quantity)
  )`

/** POST /api/orders: guarda el pedido y devuelve su detalle con el enlace de WhatsApp. */
export async function placeOrder(env: Bindings, body: unknown) {
  const given = body as {
    request?: unknown
    items?: unknown
    customer?: unknown
    total?: unknown
  } | null
  const lines = linesOf(given?.items)
  const customer = customerOf(given?.customer)
  if (!lines || !customer || !isUuid(given?.request)) return problem(400)
  const closed = () => problem(503, { reason: "cerrado" })
  if (!env.DB) return closed()
  const current = await readTerms(env.DB)
  if (!current.whatsapp) return closed()

  const confirm = async () => {
    const order = await env.DB.prepare(`select ${columns} from orders o where o.request_id = ?`)
      .bind(given!.request)
      .first<SavedOrder>()
    if (!order) return null
    const { number, items, subtotal, shipping, total } = order
    return reply({
      number,
      items,
      subtotal,
      shipping,
      total,
      text: orderText(order),
      whatsapp: whatsappLink(
        current.whatsapp!,
        "Hola, quiero confirmar mi pedido.\n\n" + orderText(order),
      ),
    })
  }
  const earlier = await confirm()
  if (earlier) return earlier

  const wanted = JSON.stringify(lines)
  const { results: found } = await env.DB.prepare(`with ${priced} select * from priced`)
    .bind(wanted)
    .all<Item & { id: string }>()
  const missing = lines.filter((l) => !found.some((f) => f.id === l.id && f.variant === l.size))
  if (missing.length)
    return problem(409, { reason: "productos", items: missing.map(({ id, size }) => ({ id, size })) })
  const subtotal = found.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const shipping = shippingFor(subtotal, customer.region, current)
  if (shipping === null) return closed()
  const total = subtotal + shipping
  // Nadie confirma un total distinto del que vio en pantalla.
  if (given!.total !== total) return problem(409, { reason: "total", subtotal, shipping, total })

  // Una sola sentencia: se guarda el pedido con todos sus productos o no se guarda nada.
  // La suma se repite en la base por si un precio cambió recién.
  await env.DB.prepare(
    `with ${priced},
    placed as (
      insert into orders (request_id, customer_name, phone, region, comuna, address, address_extra,
        delivery, shipping, subtotal)
      select ?::uuid, ?, ?, ?, ?, ?, ?, ?, ?::integer, sum(price * quantity) from priced
      having sum(price * quantity) = ?::integer and count(*) = ?::integer
      on conflict (request_id) do nothing
      returning id
    )
    insert into order_items (order_id, variant_id, product_name, variant_name, price, quantity)
    select placed.id, variant_id, product, variant, price, quantity from priced cross join placed`,
  )
    .bind(
      wanted,
      given!.request,
      customer.name,
      customer.phone,
      customer.region,
      customer.comuna,
      customer.address,
      customer.extra,
      customer.delivery,
      shipping,
      subtotal,
      lines.length,
    )
    .run()
  return (await confirm()) ?? problem(409, { reason: "cambio" })
}

/** A los pedidos confirmados les agrega el mensaje con los datos para transferir, si el dueño ya los guardó. */
async function withTransfer(env: Bindings, orders: AdminOrder[]) {
  if (!orders.some((o) => o.status === "confirmed")) return orders
  const { bank } = await readSettings(env.DB)
  return orders.map((o) =>
    bank && o.status === "confirmed" ? { ...o, transfer: transferMessage(o, bank) } : o,
  )
}
/** Revisa una compra escrita por el dueño. Devuelve un texto si algo está mal. */
function purchaseOf(value: unknown): Purchase | string {
  const given = (value ?? {}) as Partial<Record<keyof Purchase, unknown>>
  const clean = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, "") : "")
  const supplierOrder = clean(given.supplierOrder)
  const tracking = clean(given.tracking).toUpperCase()
  const cost = given.cost ?? null
  if (!/^[a-z0-9-]{1,40}$/i.test(supplierOrder)) return "Escribe el número de la compra en AliExpress."
  if (tracking && !/^[A-Z0-9-]{5,40}$/.test(tracking))
    return "Revisa el código de seguimiento: solo lleva letras, números y guiones."
  if (
    cost !== null &&
    (!Number.isInteger(cost) || (cost as number) < 0 || (cost as number) > 100_000_000)
  )
    return "Escribe lo que pagaste en pesos, sin decimales."
  return { supplierOrder, tracking: tracking || null, cost: cost as number | null }
}
/** Anota, corrige o quita una compra. Su número la identifica dentro del pedido. Devuelve un problema o nada. */
async function changePurchase(env: Bindings, number: number, method: string, body: unknown) {
  if (method === "DELETE") {
    const { supplierOrder } = (body ?? {}) as { supplierOrder?: unknown }
    if (typeof supplierOrder !== "string") return problem(400)
    await env.DB.prepare(
      `delete from purchases p using orders o
       where p.order_id = o.id and o.number = ?::integer and p.supplier_order = ?`,
    )
      .bind(number, supplierOrder)
      .run()
    return null
  }
  const purchase = purchaseOf(body)
  if (typeof purchase === "string") return problem(422, { message: purchase })
  // Solo se compra lo que ya está pagado.
  const saved = await env.DB.prepare(
    `with bought as (
      select id from orders where number = ?::integer and status in ('paid', 'shipped') for update
    ), given as (select ?::text as supplier_order, ?::text as tracking, ?::integer as cost),
    changed as (
      update purchases p set tracking = given.tracking, cost = given.cost
      from bought, given where p.order_id = bought.id and p.supplier_order = given.supplier_order
      returning p.order_id
    ), added as (
      insert into purchases (order_id, supplier_order, tracking, cost)
      select bought.id, given.* from bought, given where not exists (select 1 from changed)
    )
    select id from bought`,
  )
    .bind(number, purchase.supplierOrder, purchase.tracking, purchase.cost)
    .first()
  return saved
    ? null
    : problem(409, { message: "Marca el pedido como pagado antes de anotar la compra." })
}
/** /api/admin/orders. La sesión ya fue revisada en worker/admin.ts. */
export async function adminOrders(request: Request, env: Bindings, url: URL) {
  const [, number, purchases] =
    /^\/api\/admin\/orders\/(\d{1,9})(\/purchases)?$/.exec(url.pathname.replace(/\/$/, "")) ?? []
  const read = (where: string, ...values: unknown[]) =>
    env.DB.prepare(`select ${columns}, ${privateColumns} from orders o ${where}`)
      .bind(...values)
      .all<AdminOrder>()
  if (!number) {
    if (request.method !== "GET") return problem(405)
    const status = url.searchParams.get("status") ?? ""
    const before = Number(url.searchParams.get("before") ?? 0)
    if ((status && !Object.hasOwn(stages, status)) || !Number.isInteger(before)) return problem(400)
    const { results } = await read(
      `where (? = '' or o.status = ?) and (?::integer = 0 or o.number < ?::integer)
       order by o.number desc limit ${PAGE + 1}`,
      status,
      status,
      before,
      before,
    )
    const waiting = await env.DB.prepare(
      "select count(*)::int as count from orders where status = 'new'",
    )
      .bind()
      .first<{ count: number }>()
    return reply({
      waiting: waiting!.count,
      orders: await withTransfer(env, results.slice(0, PAGE)),
      more: results.length > PAGE,
    })
  }
  if (request.method !== "POST" && !(purchases && request.method === "DELETE")) return problem(405)
  if (request.headers.get("origin") !== url.origin) return problem(403)
  if (!request.headers.get("content-type")?.startsWith("application/json")) return problem(415)
  if (purchases) {
    const failed = await changePurchase(env, Number(number), request.method, await request.json())
    if (failed) return failed
    const [order] = (await read("where o.number = ?::integer", Number(number))).results
    return order ? reply({ order }) : problem(404)
  }
  const { status } = ((await request.json()) ?? {}) as { status?: Stage }
  const from = (Object.keys(stages) as Stage[]).filter((s) => nextStages[s].includes(status!))
  if (!from.length) return problem(400)
  // Todo ocurre en una sentencia: confirmar descuenta el stock y cancelar lo devuelve si ya se había descontado.
  // Solo cambia si el pedido sigue en un estado anterior, así dos pestañas no lo mueven dos veces.
  let changed: unknown = null
  let short = false
  try {
    changed = await env.DB.prepare(
      `with was as (
        select id, status from orders
        where number = ?::integer and status in (${from.map(() => "?").join()}) for update
      ), moved as (
        update orders o set status = ? from was where o.id = was.id returning o.id
      ), change as (
        select i.variant_id, sum(i.quantity) * (case
          when ? = 'confirmed' then -1
          when ? = 'cancelled' and was.status <> 'new' then 1
          else 0 end) as units
        from order_items i join was on was.id = i.order_id group by i.variant_id, was.status
      ), stocked as (
        update variants v set stock = v.stock + change.units
        from change where v.id = change.variant_id and change.units <> 0 and v.stock is not null
      )
      select id from moved`,
    )
      .bind(Number(number), ...from, status, status, status)
      .first()
  } catch (error) {
    // 23514: el stock quedaría bajo cero.
    if ((error as { code?: string }).code !== "23514") throw error
    short = true
  }
  const { results } = await read("where o.number = ?::integer", Number(number))
  const [order] = await withTransfer(env, results)
  if (!order) return problem(404)
  return changed ? reply({ order }) : problem(409, { order, reason: short ? "stock" : "estado" })
}
