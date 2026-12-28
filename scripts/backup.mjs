/** Lo que se respalda, en el orden en que se puede volver a guardar. Las fotos van aparte, por su peso. */
export const TABLES = [
  "categories",
  "products",
  "variants",
  "variant_suppliers",
  "orders",
  "order_items",
  "purchases",
  "store_settings",
]
/**
 * Guarda en una base ya migrada un respaldo descargado de la administración. Reemplaza el catálogo y las
 * condiciones de la tienda; si la base ya tiene pedidos se detiene, para no perderlos.
 * @param {{ exec: (sql: string) => Promise<unknown>, query: (sql: string, params?: any[]) => Promise<{ rows: any[] }> }} db
 * @param {string} text una línea con las tablas y luego una por cada grupo de fotos
 * @returns {Promise<Record<string, number>>} cuántas filas quedaron en cada tabla
 */
export async function restore(db, text) {
  const [main, ...photos] = text
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line))
  if (!main?.tables || !TABLES.every((name) => Array.isArray(main.tables[name])))
    throw new Error("El archivo no es un respaldo de la tienda o está incompleto.")
  const insert = async (table, rows, where = "") => {
    if (!rows.length) return
    const { rows: columns } = await db.query(
      "select column_name from information_schema.columns where table_schema = 'public' and table_name = $1 and is_generated = 'NEVER'",
      [table],
    )
    // Un respaldo antiguo puede no tener las columnas nuevas: quedan con su valor por defecto.
    const names = columns.map((c) => c.column_name).filter((name) => name in rows[0])
    await db.query(
      `insert into ${table} (${names}) overriding system value
       select ${names} from jsonb_populate_recordset(null::${table}, $1::jsonb) ${where}`,
      [JSON.stringify(rows)],
    )
  }
  await db.exec("begin")
  try {
    const { rows } = await db.query("select 1 from orders limit 1")
    if (rows.length) throw new Error("La base ya tiene pedidos. Restaura el respaldo en una base vacía.")
    await db.exec("delete from products; delete from categories; delete from store_settings")
    for (const table of TABLES) await insert(table, main.tables[table])
    // Una foto pudo subirse a un producto creado mientras se descargaba el respaldo.
    for (const group of photos)
      await insert("photos", group, "where product_id in (select id from products)")
    await db.query(
      "select setval(pg_get_serial_sequence('orders', 'number'), max(number)) from orders having count(*) > 0",
    )
    const counts = await db.query(
      "select " +
        [...TABLES, "photos"].map((t) => `(select count(*)::int from ${t}) as ${t}`).join(", "),
    )
    await db.exec("commit")
    return counts.rows[0]
  } catch (error) {
    await db.exec("rollback")
    throw error
  }
}
