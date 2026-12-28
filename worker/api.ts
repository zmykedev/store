import type { D1Database } from "@cloudflare/workers-types"
import { admin } from "./admin.ts"
import { photo, readCatalog } from "./catalog.ts"
import { placeOrder } from "./orders.ts"
import { problem, reply } from "./reply.ts"
import { readTerms } from "./settings.ts"
export type Bindings = {
  DB: D1Database
  ADMIN_EMAIL?: string
  ADMIN_PASSWORD?: string
}
export async function api(request: Request, env: Bindings) {
  try {
    const url = new URL(request.url)
    const path = url.pathname.replace(/\/$/, "")
    const method = request.method
    if (path === "/api/admin" || path.startsWith("/api/admin/")) return await admin(request, env, url)
    if (method === "GET" && path.startsWith("/fotos/"))
      return env.DB ? await photo(env, path.slice("/fotos/".length)) : problem(503)
    if (method === "GET" && path === "/api/catalog")
      return env.DB ? reply(await readCatalog(env.DB)) : problem(503)
    if (path === "/api/tienda") {
      if (method !== "GET") return problem(405)
      return env.DB ? reply(await readTerms(env.DB)) : problem(503)
    }
    if (path !== "/api/orders") return problem(404)
    if (method !== "POST") return problem(405)
    if (request.headers.get("origin") !== url.origin) return problem(403)
    if (!request.headers.get("content-type")?.startsWith("application/json")) return problem(415)
    const body = await request.text()
    if (body.length > 8000) return problem(413)
    return await placeOrder(env, JSON.parse(body))
  } catch (error) {
    if (error instanceof SyntaxError) return problem(400)
    console.error("Falla de la API:", error)
    return problem(502)
  }
}
