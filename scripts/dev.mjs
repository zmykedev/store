import next from "next"
import { createServer } from "node:http"
import { mkdirSync, existsSync } from "node:fs"
import { PGlite } from "@electric-sql/pglite"
import { api } from "../worker/api.ts"
import { migrate } from "./migrations.mjs"
import { database } from "./server.mjs"
const argument = (name) => process.argv[process.argv.indexOf(name) + 1]
const port = Number(process.argv.includes("--port") ? argument("--port") : process.env.PORT || 3000)
const hostname = process.env.SITES_MANAGED_LINUX_CONTAINER === "1" ? "0.0.0.0" : "127.0.0.1"
const useBuild =
  process.argv.includes("--built") ||
  (process.env.SITES_MANAGED_LINUX_CONTAINER === "1" && existsSync("dist/server/index.js"))
const preview = useBuild ? (await import("./preview.mjs")).preview : null
const app = useBuild ? null : next({ dev: true, turbopack: true, hostname, port })
await app?.prepare()
const handle = app?.getRequestHandler()
mkdirSync(".sites-runtime", { recursive: true })
const sql = new PGlite(".sites-runtime/postgres")
await migrate(sql)
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env
const env = { DB: database(sql), ADMIN_EMAIL, ADMIN_PASSWORD }
const server = createServer(async (req, res) => {
  if (handle && !/^\/(api|fotos)\//.test(req.url)) return handle(req, res)
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const origin = req.headers.origin || "http://" + req.headers.host
  const request = new Request(new URL(req.url, origin), {
    method: req.method,
    headers: { ...req.headers, "oai-authenticated-user-id": "local" },
    body: chunks.length ? Buffer.concat(chunks) : undefined,
  })
  const response = await (preview ?? api)(request, env)
  res.writeHead(response.status, Object.fromEntries(response.headers))
  res.end(Buffer.from(await response.arrayBuffer()))
})
if (app) server.on("upgrade", app.getUpgradeHandler())
server.listen(port, hostname, () => console.log("Local: http://localhost:" + port))
