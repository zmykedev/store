import next from "next"
import { createServer } from "node:http"
import { DatabaseSync } from "node:sqlite"
import { readFileSync, readdirSync, mkdirSync, existsSync } from "node:fs"
import { api } from "../worker/api.ts"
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
const sql = new DatabaseSync(".sites-runtime/dev.sqlite")
sql.exec("CREATE TABLE IF NOT EXISTS migrations (version TEXT PRIMARY KEY)")
for (const filename of readdirSync("drizzle")
  .filter((s) => s.endsWith(".sql"))
  .sort()) {
  if (!sql.prepare("SELECT version FROM migrations WHERE version=?").get(filename)) {
    sql.exec(readFileSync("drizzle/" + filename, "utf8"))
    sql.prepare("INSERT INTO migrations VALUES (?)").run(filename)
  }
}
const DB = {
  prepare(query) {
    const stmt = sql.prepare(query)
    return {
      bind(...args) {
        return {
          run: () => stmt.run(...args),
          first: () => stmt.get(...args),
          all: () => ({ results: stmt.all(...args) }),
        }
      },
    }
  },
}
const server = createServer(async (req, res) => {
  if (handle && !req.url.startsWith("/api/")) return handle(req, res)
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const origin = req.headers.origin || "http://" + req.headers.host
  const request = new Request(new URL(req.url, origin), {
    method: req.method,
    headers: { ...req.headers, "oai-authenticated-user-id": "local" },
    body: chunks.length ? Buffer.concat(chunks) : undefined,
  })
  const response = await (preview ?? api)(request, { DB })
  res.writeHead(response.status, Object.fromEntries(response.headers))
  res.end(Buffer.from(await response.arrayBuffer()))
})
if (app) server.on("upgrade", app.getUpgradeHandler())
server.listen(port, hostname, () => console.log("Local: http://localhost:" + port))
