import { randomUUID } from "node:crypto"

const LIMIT = 64 * 1024
const COOKIE = "comprador"

/** Adapta un pool de Postgres a la interfaz de D1 que usa worker/api.ts. */
export function database(pool) {
  return {
    prepare(query) {
      let index = 0
      const text = query.replace(/\?/g, () => "$" + ++index)
      return {
        bind(...values) {
          const rows = async () => (await pool.query(text, values)).rows
          return {
            run: rows,
            first: async () => (await rows())[0] ?? null,
            all: async () => ({ results: await rows() }),
          }
        },
      }
    },
  }
}

async function health(pool) {
  if (!pool) return "sin configurar"
  try {
    await pool.query("SELECT 1")
    return "conectada"
  } catch (error) {
    console.error("Base de datos sin conexión:", error.message)
    return "sin conexión"
  }
}

/** Atiende una petición de Node con un manejador fetch (request, env). */
export function listener(handle, { pool, env }) {
  return async (req, res) => {
    try {
      const proto = req.headers["x-forwarded-proto"]?.split(",")[0].trim() || "http"
      const url = new URL(proto + "://" + req.headers.host + req.url)
      if (url.pathname === "/api/health") {
        res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" })
        return res.end(JSON.stringify({ ok: true, database: await health(pool) }))
      }
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > LIMIT) {
          res.writeHead(413, { Connection: "close" })
          return res.end()
        }
        chunks.push(chunk)
      }
      // Cualquiera puede enviar este encabezado: el comprador se identifica solo con nuestra cookie.
      const { "oai-authenticated-user-id": _, ...headers } = req.headers
      const isApi = url.pathname.startsWith("/api/")
      const known = headers.cookie?.match(
        new RegExp("(?:^|;\\s*)" + COOKIE + "=([0-9a-f-]{36})(?:;|$)"),
      )?.[1]
      const buyer = known ?? randomUUID()
      if (isApi) headers["oai-authenticated-user-id"] = buyer
      const response = await handle(
        new Request(url, {
          method: req.method,
          headers,
          body: chunks.length ? Buffer.concat(chunks) : undefined,
        }),
        env,
      )
      const output = Object.fromEntries(response.headers)
      const cookies = response.headers.getSetCookie()
      if (isApi && !known) {
        const secure = proto === "https" ? "; Secure" : ""
        cookies.push(COOKIE + "=" + buyer + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000" + secure)
      }
      if (cookies.length) output["set-cookie"] = cookies
      res.writeHead(response.status, output)
      res.end(Buffer.from(await response.arrayBuffer()))
    } catch (error) {
      const invalid = error instanceof URIError || error.code === "ERR_INVALID_URL"
      if (!invalid) console.error(error)
      if (!res.headersSent) res.writeHead(invalid ? 400 : 500)
      res.end()
    }
  }
}
