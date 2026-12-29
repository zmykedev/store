import { readFileSync, readdirSync } from "node:fs"
/**
 * Aplica en orden los archivos de db/migrations/ que falten. Si uno falla, no deja cambios a medias.
 * @param {{ exec: (sql: string) => Promise<unknown>, query: (sql: string, params?: any[]) => Promise<{ rows: any[] }> }} db
 * @param {string | Record<string, string>} source la carpeta, o el contenido de cada archivo según su ruta
 * @returns {Promise<string[]>} los archivos aplicados
 */
export async function migrate(db, source = "db/migrations") {
  const applied = []
  const files = new Map(
    typeof source === "string"
      ? readdirSync(source).map((name) => [name, () => readFileSync(source + "/" + name, "utf8")])
      : Object.entries(source).map(([path, sql]) => [path.split("/").at(-1), () => sql]),
  )
  // Evita que dos servidores migren a la vez.
  await db.exec("select pg_advisory_lock(20261228)")
  try {
    await db.exec(
      "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
    )
    const { rows } = await db.query("select name from schema_migrations")
    const done = new Set(rows.map((row) => row.name))
    for (const name of [...files.keys()].sort()) {
      if (!name.endsWith(".sql") || done.has(name)) continue
      await db.exec("begin")
      try {
        await db.exec(files.get(name)())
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

/**
 * La base de Amplify trae una API pública de datos. La tienda no la usa: con esto, aunque alguien le diera
 * permisos por error, no entrega ninguna fila. No afecta al dueño de las tablas, que es quien se conecta.
 * @param {{ exec: (sql: string) => Promise<unknown> }} db
 */
export const protect = (db) =>
  db.exec(`
    do $$
    declare
      name text;
      role text;
    begin
      for name in select tablename from pg_tables where schemaname = 'public' and not rowsecurity loop
        execute format('alter table public.%I enable row level security', name);
        for role in select rolname from pg_roles where rolname in ('anon', 'authenticated') loop
          execute format('revoke all on public.%I from %I', name, role);
        end loop;
      end loop;
    end $$`)
