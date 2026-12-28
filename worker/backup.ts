import { z } from "zod"
import { TABLES } from "../scripts/backup.mjs"
import type { Bindings } from "./api"
import { problem, reply } from "./reply.ts"

/** Las fotos se entregan de a pocas para no llenar la memoria del servidor. */
const PHOTOS = 5
/** Respaldo de la tienda, con datos de clientes. worker/admin.ts ya comprobó la sesión. */
export async function backup(request: Request, env: Bindings, url: URL) {
  if (request.method !== "GET") return problem(405)
  const path = url.pathname.replace(/\/$/, "")
  if (path === "/api/admin/backup") {
    // Una sola consulta: todas las tablas quedan como estaban en el mismo instante.
    const fields = TABLES.map(
      (name) => `'${name}', (select coalesce(json_agg(t), '[]') from ${name} t)`,
    ).join(", ")
    return reply(
      await env.DB.prepare(`select now() as created_at, json_build_object(${fields}) as tables`)
        .bind()
        .first(),
    )
  }
  if (path !== "/api/admin/backup/photos") return problem(404)
  const after = url.searchParams.get("after") ?? "00000000-0000-0000-0000-000000000000"
  if (!z.guid().safeParse(after).success) return problem(400)
  const { results } = await env.DB.prepare(
    `select to_json(t) as row from (select * from photos where id > ? order by id limit ${PHOTOS}) t`,
  )
    .bind(after)
    .all<{ row: unknown }>()
  return reply(results.map(({ row }) => row))
}
