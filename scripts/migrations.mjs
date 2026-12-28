import { readFileSync, readdirSync } from "node:fs"
/**
 * Aplica en orden los archivos de migrations/ que falten. Si uno falla, no deja cambios a medias.
 * @param {{ exec: (sql: string) => Promise<unknown>, query: (sql: string, params?: any[]) => Promise<{ rows: any[] }> }} db
 * @returns {Promise<string[]>} los archivos aplicados
 */
export async function migrate(db, folder = "migrations") {
  const applied = []
  // Evita que dos servidores migren a la vez.
  await db.exec("select pg_advisory_lock(20261228)")
  try {
    await db.exec(
      "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
    )
    const { rows } = await db.query("select name from schema_migrations")
    const done = new Set(rows.map((row) => row.name))
    const files = readdirSync(folder).filter((name) => name.endsWith(".sql"))
    for (const name of files.sort()) {
      if (done.has(name)) continue
      await db.exec("begin")
      try {
        await db.exec(readFileSync(folder + "/" + name, "utf8"))
        await db.query("insert into schema_migrations (name) values ($1)", [name])
        await db.exec("commit")
      } catch (error) {
        await db.exec("rollback")
        throw error
      }
      applied.push(name)
    }
  } finally {
    await db.exec("select pg_advisory_unlock(20261228)")
  }
  return applied
}
