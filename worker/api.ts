import type { D1Database } from "@cloudflare/workers-types"
import { type Line, byId, validBag, delivery, total, lineKey } from "../lib/store.ts"
import { validTask } from "../lib/tasks.ts"
export type Bindings = { DB: D1Database; MP_ACCESS_TOKEN?: string; MP_WEBHOOK_SECRET?: string }
const reply = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "no-store" } })
const problem = (status: number) => reply({ error: status }, status)
const endpoint = "https://api.mercadopago.com"
export function preference(items: Line[], origin: string, ref: string) {
  const shipping = delivery(items)
  const back = origin + "/?retorno=1&ref=" + ref
  return {
    items: [
      ...items.map((line) => {
        const p = byId(line.id)!
        return {
          id: lineKey(line),
          title: p.name + " · " + line.size,
          quantity: line.quantity,
          currency_id: "CLP",
          unit_price: p.price,
        }
      }),
      ...(shipping
        ? [{ id: "envio", title: "Envío", quantity: 1, currency_id: "CLP", unit_price: shipping }]
        : []),
    ],
    external_reference: ref,
    back_urls: { success: back, failure: back, pending: back },
    auto_return: "approved",
  }
}
async function checkout(env: Bindings, owner: string, body: unknown, origin: string) {
  const lines = (body as { items?: unknown })?.items
  if (!validBag(lines) || !lines.length) return problem(400)
  const items = lines.map(({ id, size, quantity }) => ({ id, size, quantity }))
  if (!env.MP_ACCESS_TOKEN) return reply({ preview: true, total: total(items) })
  const ref = crypto.randomUUID()
  const result = await fetch(endpoint + "/checkout/preferences", {
    method: "POST",
    headers: { Authorization: "Bearer " + env.MP_ACCESS_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify(preference(items, origin, ref)),
    signal: AbortSignal.timeout(8000),
  })
  if (!result.ok) return problem(502)
  const data = (await result.json()) as { sandbox_init_point?: string }
  if (!data.sandbox_init_point) return problem(502)
  const redirect = new URL(data.sandbox_init_point)
  if (
    redirect.protocol !== "https:" ||
    !["sandbox.mercadopago.cl", "sandbox.mercadopago.com"].includes(redirect.hostname)
  )
    return problem(502)
  await env.DB.prepare("INSERT INTO orders (ref,owner,items,total) VALUES (?,?,?,?)")
    .bind(ref, owner, JSON.stringify(items), total(items))
    .run()
  return reply({ url: redirect.href })
}
async function verifyPayment(env: Bindings, owner: string, id: string, ref: string, webhook = false) {
  if (!env.MP_ACCESS_TOKEN || !/^\d{1,25}$/.test(id)) return problem(400)
  const check = await fetch(endpoint + "/v1/payments/" + id, {
    headers: { Authorization: "Bearer " + env.MP_ACCESS_TOKEN },
    signal: AbortSignal.timeout(8000),
  })
  if (!check.ok) return problem(502)
  const payment = (await check.json()) as {
    status: string
    external_reference: string
    transaction_amount: number
    currency_id: string
    live_mode: boolean
  }
  const code = payment.external_reference
  if (!code || (!webhook && code !== ref)) return problem(400)
  const order = await env.DB.prepare("SELECT owner,total FROM orders WHERE ref = ?")
    .bind(code)
    .first<{ owner: string; total: number }>()
  if (!order || (!webhook && owner !== order.owner)) return problem(404)
  if (
    payment.live_mode !== false ||
    payment.currency_id !== "CLP" ||
    order.total !== payment.transaction_amount
  )
    return problem(409)
  await env.DB.prepare(
    "UPDATE orders SET status=?, payment_id=? WHERE ref=? AND (payment_id IS NULL OR payment_id=? OR status!='approved')",
  )
    .bind(payment.status, id, code, id)
    .run()
  return reply({ status: payment.status })
}
async function webhook(request: Request, env: Bindings, url: URL) {
  const secret = env.MP_WEBHOOK_SECRET
  const signature = request.headers.get("x-signature") ?? ""
  const rid = request.headers.get("x-request-id")
  const id = url.searchParams.get("data.id")
  const parts: Record<string, string> = Object.fromEntries(
    signature.split(",").map((p) => p.trim().split("=")),
  )
  if (!secret || !rid || !id || !/^\d+$/.test(parts.ts) || !/^[a-f0-9]{64}$/i.test(parts.v1))
    return problem(401)
  const encode = new TextEncoder()
  const key = await crypto.subtle.importKey(
    "raw",
    encode.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  )
  const mac = Uint8Array.from(parts.v1.match(/../g)!, (s) => parseInt(s, 16))
  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    mac,
    encode.encode("id:" + id + ";request-id:" + rid + ";ts:" + parts.ts + ";"),
  )
  return valid ? verifyPayment(env, "", id, "", true) : problem(401)
}
export async function api(request: Request, env: Bindings) {
  try {
    const url = new URL(request.url)
    const path = url.pathname.replace(/\/$/, "")
    const method = request.method
    if (method === "POST" && path === "/api/webhook") return await webhook(request, env, url)
    const owner = request.headers.get("oai-authenticated-user-id")
    if (!owner) return problem(401)
    if (method === "GET" && path === "/api/payment")
      return await verifyPayment(
        env,
        owner,
        url.searchParams.get("id") || "",
        url.searchParams.get("ref") || "",
      )
    if (method === "GET" && path === "/api/tasks") {
      const { results } = await env.DB.prepare(
        "SELECT id,label,phase,status FROM tasks WHERE owner=? ORDER BY rowid",
      )
        .bind(owner)
        .all()
      return reply(results)
    }
    if (!["PUT", "DELETE", "POST"].includes(method)) return problem(405)
    if (request.headers.get("origin") !== url.origin) return problem(403)
    if (!request.headers.get("content-type")?.startsWith("application/json")) return problem(415)
    const body = await request.text()
    if (body.length > 8000) return problem(413)
    const payload = JSON.parse(body)
    if (path === "/api/checkout" && method === "POST")
      return await checkout(env, owner, payload, url.origin)
    if (path !== "/api/tasks" || !validTask(payload)) return problem(400)
    const { id, label, phase, status } = payload
    if (method === "DELETE" && id.startsWith("custom-")) {
      await env.DB.prepare("DELETE FROM tasks WHERE owner=? AND id=?").bind(owner, id).run()
    } else if (method === "PUT") {
      await env.DB.prepare(
        "INSERT INTO tasks (owner,id,label,phase,status) VALUES (?,?,?,?,?) ON CONFLICT(owner,id) DO UPDATE SET status=excluded.status",
      )
        .bind(owner, id, label, phase, status)
        .run()
    } else return problem(405)
    return reply({ saved: true })
  } catch (error) {
    return problem(error instanceof SyntaxError ? 400 : 502)
  }
}
