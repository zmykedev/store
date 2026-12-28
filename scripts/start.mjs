import { createServer } from "node:http"
import { existsSync } from "node:fs"
import pg from "pg"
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

const env = {
  DB: pool ? database(pool) : undefined,
  MP_ACCESS_TOKEN,
  MP_WEBHOOK_SECRET,
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
}
const port = Number(process.env.PORT || 3000)
const server = createServer(listener(preview, { pool, env }))
server.listen(port, "0.0.0.0", () => console.log("Tienda en el puerto " + port))
process.on("SIGTERM", () => server.close(() => (pool ? pool.end() : undefined)))
