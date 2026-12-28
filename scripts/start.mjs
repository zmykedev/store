import { createServer } from "node:http"
import { existsSync } from "node:fs"
import pg from "pg"
import { migrate } from "./migrations.mjs"
import { database, listener } from "./server.mjs"

if (!existsSync("dist/server/index.js")) {
  console.error("Falta la compilación: ejecuta npm run build antes de npm run start.")
  process.exit(1)
}
const { preview } = await import("./preview.mjs")
const { DATABASE_URL, MP_ACCESS_TOKEN, MP_WEBHOOK_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env
const pool = DATABASE_URL
  ? new pg.Pool({ connectionString: DATABASE_URL, connectionTimeoutMillis: 5000 })
  : null
// Sin este aviso, un corte de la base de datos detendría el servidor.
pool?.on("error", (error) => console.error("Conexión perdida con la base de datos:", error.message))
if (!pool) console.warn("DATABASE_URL no está configurada: la tienda funciona sin base de datos.")

// Crea o actualiza las tablas antes de atender. Si falla, la tienda sigue en línea y el error queda en el registro.
if (pool) {
  let client
  try {
    client = await pool.connect()
    const applied = await migrate({
      exec: (sql) => client.query(sql),
      query: (sql, params) => client.query(sql, params),
    })
    console.log(
      applied.length ? "Migraciones aplicadas: " + applied.join(", ") : "La base ya está al día.",
    )
    client.release()
  } catch (error) {
    client?.release(true)
    console.error("No se pudieron aplicar las migraciones:", error.message)
  }
}

const env = {
  DB: pool ? database(pool) : undefined,
  MP_ACCESS_TOKEN,
  MP_WEBHOOK_SECRET,
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
}
const port = Number(process.env.PORT || 3000)
const server = createServer(
  listener(preview, { pool, env, behindRender: process.env.RENDER === "true" }),
)
// Corta a quien envía su petición muy lento para mantener ocupado el servidor.
server.headersTimeout = 10_000
server.requestTimeout = 20_000
server.listen(port, "0.0.0.0", () => console.log("Tienda en el puerto " + port))
process.on("SIGTERM", () => server.close(() => (pool ? pool.end() : undefined)))
