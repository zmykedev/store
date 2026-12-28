import { readFileSync } from "node:fs"
import pg from "pg"
import { restore } from "./backup.mjs"
import { migrate } from "./migrations.mjs"
const [file] = process.argv.slice(2)
if (!process.env.DATABASE_URL) throw Error("Falta DATABASE_URL")
if (!file) throw Error("Indica el archivo: npm run restore -- respaldo.jsonl")
const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
await client.connect()
const db = {
  exec: (sql) => client.query(sql),
  query: (sql, params) => client.query(sql, params),
}
try {
  await migrate(db)
  console.log("Respaldo restaurado:", await restore(db, readFileSync(file, "utf8")))
} finally {
  await client.end()
}
