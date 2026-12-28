import pg from "pg"
import { migrate } from "./migrations.mjs"
if (!process.env.DATABASE_URL) throw Error("Falta DATABASE_URL")
const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
await client.connect()
try {
  const applied = await migrate({
    exec: (sql) => client.query(sql),
    query: (sql, params) => client.query(sql, params),
  })
  console.log(
    applied.length ? "Migraciones aplicadas: " + applied.join(", ") : "La base ya está al día.",
  )
} finally {
  await client.end()
}
