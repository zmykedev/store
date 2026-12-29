import { randomUUID } from "node:crypto"

const LIMIT = 64 * 1024
/** Un poco más que MAX_PHOTO_BYTES de worker/catalog.ts, para que ahí se explique el error. */
const PHOTO_LIMIT = 2_100_000
const COOKIE = "comprador"
const METHODS = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
const MINUTE = 60_000
const MAX_VISITORS = 10_000

/** Van en todas las respuestas. La política de contenido de cada página la define worker/index.ts. */
export const SECURITY = {
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Permissions-Policy": "camera=(), geolocation=(), microphone=(), payment=(), usb=()",
  "Referrer-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
}

/** Cuenta las peticiones de cada visitante. Vive en memoria: se reinicia con el servidor. */
export function limiter(max, period, now = Date.now) {
  let visits = new Map()
  let start = now()
  return (visitor) => {
    // Vaciarlo al llenarse evita que miles de direcciones agoten la memoria.
    if (now() - start >= period || visits.size >= MAX_VISITORS) {
      visits = new Map()
      start = now()
    }
    const count = (visits.get(visitor) ?? 0) + 1
    visits.set(visitor, count)
    return count <= max
  }
}

/**
 * `header` es el encabezado en que el alojamiento escribe la dirección del visitante; sin él, se usa la de
 * la conexión. En Render es CF-Connecting-IP: Cloudflare rechaza a quien intente enviarlo, mientras que
 * X-Forwarded-For se puede falsificar. Si faltara, devuelve null para no juntar a todos bajo la dirección
 * del proxy.
 */
export function visitorOf(req, header) {
  const address = header === undefined ? req.socket.remoteAddress : req.headers[header]
  if (!address) return null
  // Una conexión IPv6 suele tener un bloque /64 completo: cuenta como un solo visitante.
  if (!address.includes(":") || address.includes(".")) return address
  const [left, right] = address.split("::")
  const head = left ? left.split(":") : []
  const tail = right ? right.split(":") : []
  const zeros = right === undefined ? 0 : Math.max(0, 8 - head.length - tail.length)
  return [...head, ...Array(zeros).fill("0"), ...tail]
    .slice(0, 4)
    .map((part) => part.replace(/^0+(?=.)/, "").toLowerCase())
    .join(":")
}

/**
 * Amplify llama al servidor por una dirección interna y deja la del visitante en X-Forwarded-Host. La API
 * la necesita para comparar el origen. El sitio público siempre es HTTPS.
 */
export function viewer(req) {
  const host = req.headers["x-forwarded-host"]?.split(",")[0].trim()
  if (host) req.headers.host = host
  if (!/^localhost(:|$)/.test(req.headers.host ?? "")) req.headers["x-forwarded-proto"] = "https"
  return req
}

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
            text,
            values,
          }
        },
      }
    },
    /** Ejecuta varias consultas en una transacción: si una falla, no se guarda ninguna. */
    async batch(statements) {
      const all = async (client) => {
        const results = []
        for (const { text, values } of statements)
          results.push({ results: (await client.query(text, values)).rows })
        return results
      }
      // PGlite tiene una sola conexión y su propia forma de abrir una transacción.
      if (pool.transaction) return pool.transaction(all)
      const client = await pool.connect()
      let failure
      try {
        await client.query("begin")
        const results = await all(client)
        await client.query("commit")
        return results
      } catch (error) {
        failure = error
        await client.query("rollback").catch(() => {})
        throw error
      } finally {
        client.release(failure)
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
export function listener(handle, { pool, env, visitorHeader }) {
  const general = limiter(120, MINUTE)
  // Mismo plazo que el aviso de components/admin.tsx.
  const login = limiter(10, 15 * MINUTE)
  // Varios clientes pueden compartir la dirección de su red móvil: el límite deja espacio para eso.
  const orders = limiter(20, 15 * MINUTE)
  // Una página muestra muchas fotos a la vez, y cada una se lee de la base.
  const photos = limiter(600, MINUTE)
  return async (req, res) => {
    for (const [name, value] of Object.entries(SECURITY)) res.setHeader(name, value)
    try {
      const forwarded = req.headers["x-forwarded-proto"]?.split(",")[0].trim()
      const proto = forwarded === "https" ? "https" : "http"
      if (proto === "https") res.setHeader("Strict-Transport-Security", "max-age=31536000")
      if (!METHODS.includes(req.method)) {
        res.writeHead(405, { Connection: "close" })
        return res.end()
      }
      const url = new URL(proto + "://" + req.headers.host + req.url)
      if (url.pathname === "/api/health") {
        res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" })
        return res.end(JSON.stringify({ ok: true, database: await health(pool) }))
      }
      const isApi = url.pathname.startsWith("/api/")
      const isPhoto = url.pathname.startsWith("/fotos/")
      if (isApi || isPhoto) {
        const visitor = visitorOf(req, visitorHeader)
        const isLogin = url.pathname.startsWith("/api/admin/login")
        const isOrder = req.method === "POST" && url.pathname.startsWith("/api/orders")
        const allowed =
          !visitor ||
          ((isPhoto ? photos : general)(visitor) &&
            (!isLogin || login(visitor)) &&
            (!isOrder || orders(visitor)))
        if (!allowed) {
          res.writeHead(429, {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
            "Retry-After": isLogin || isOrder ? "900" : "60",
            Connection: "close",
          })
          return res.end(JSON.stringify({ error: 429 }))
        }
      }
      const chunks = []
      let size = 0
      const limit = url.pathname.startsWith("/api/admin/photos") ? PHOTO_LIMIT : LIMIT
      for await (const chunk of req) {
        size += chunk.length
        if (size > limit) {
          res.writeHead(413, { Connection: "close" })
          return res.end()
        }
        chunks.push(chunk)
      }
      // Cualquiera puede enviar este encabezado: el comprador se identifica solo con nuestra cookie.
      const { "oai-authenticated-user-id": _, ...headers } = req.headers
      const known = headers.cookie?.match(
        new RegExp("(?:^|;\\s*)" + COOKIE + "=([0-9a-f-]{36})(?:;|$)"),
      )?.[1]
      const buyer = known ?? randomUUID()
      if (isApi) headers["oai-authenticated-user-id"] = buyer
      const response = await handle(
        new Request(url, {
          method: req.method,
          headers,
          // Un GET o HEAD con cuerpo no es válido para Request: se descarta.
          body:
            chunks.length && !["GET", "HEAD"].includes(req.method) ? Buffer.concat(chunks) : undefined,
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
