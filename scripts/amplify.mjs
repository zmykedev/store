/** Servidor de la tienda en AWS Amplify. scripts/amplify-build.mjs lo empaqueta en .amplify/. */
import { createServer } from "node:http"
import { createDatabaseConnector } from "@aws-amplifygen3/db-js"
import pg from "pg"
import worker from "../dist/server/index.js"
import { onDemand } from "./amplify-db.mjs"
import { database, listener, viewer } from "./server.mjs"

// Van dentro del paquete: en Amplify no está la carpeta del repositorio.
const migrations = import.meta.glob("../db/migrations/*.sql", {
  query: "?raw",
  import: "default",
  eager: true,
})
const { AWS_LAMBDA_HTTP_ENDPOINT, DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD, VISITOR_HEADER } =
  process.env

// DATABASE_URL solo sirve para probar el paquete con una base local: en Amplify la clave es temporal.
const settings = async () =>
  DATABASE_URL ? { connectionString: DATABASE_URL } : await createDatabaseConnector().pgConfig()
const pool = onDemand(async () => {
  // Cerrar pronto las conexiones sin uso deja que la base se duerma.
  const opened = new pg.Pool({ ...(await settings()), idleTimeoutMillis: 5000 })
  opened.on("error", (error) => console.error("Conexión perdida con la base de datos:", error.message))
  return opened
}, migrations)

if (!VISITOR_HEADER)
  console.warn("VISITOR_HEADER no está configurada: no se limitan las peticiones de cada visitante.")
const handle = listener((request, env) => worker.fetch(request, env), {
  pool,
  env: { DB: database(pool), ADMIN_EMAIL, ADMIN_PASSWORD },
  visitorHeader: VISITOR_HEADER?.toLowerCase() || "",
})
const server = createServer((req, res) => handle(viewer(req), res))
server.headersTimeout = 10_000
server.requestTimeout = 20_000
// Amplify indica en esta variable dónde debe escuchar el servidor.
const [, host, port] = /^(.+):(\d+)$/.exec(AWS_LAMBDA_HTTP_ENDPOINT ?? "") ?? ["", "localhost", 3000]
server.listen(Number(port), host, () => console.log("Tienda en el puerto " + port))
process.on("SIGTERM", () => server.close(() => process.exit(0)))
