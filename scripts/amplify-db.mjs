import { migrate, protect } from "./migrations.mjs"
/**
 * Un pool que se abre con la primera consulta, para no despertar la base al mostrar una página. Antes de
 * esa consulta aplica las migraciones que falten. Si algo falla, la siguiente vuelve a intentarlo.
 * @param {() => Promise<any>} connect
 * @param {Record<string, string>} migrations
 */
export function onDemand(connect, migrations) {
  let opening
  const open = async () => {
    const pool = await connect()
    try {
      const client = await pool.connect()
      let failure
      try {
        const db = {
          exec: (sql) => client.query(sql),
          query: (sql, params) => client.query(sql, params),
        }
        const applied = await migrate(db, migrations)
        await protect(db)
        if (applied.length) console.log("Migraciones aplicadas: " + applied.join(", "))
      } catch (error) {
        failure = error
        throw error
      } finally {
        client.release(failure)
      }
      return pool
    } catch (error) {
      await pool.end()
      throw error
    }
  }
  const ready = () =>
    (opening ??= open().catch((error) => {
      opening = undefined
      throw error
    }))
  return {
    query: async (...args) => (await ready()).query(...args),
    connect: async () => (await ready()).connect(),
  }
}
