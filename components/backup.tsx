import { useState } from "react"
import { call } from "./admin-api"

type Photo = { id: string }
/** Una línea con las tablas y luego una por cada grupo de fotos. La lee scripts/backup.mjs. */
async function collect() {
  const lines = [JSON.stringify(await call("backup")) + "\n"]
  for (let after = ""; ;) {
    const photos = await call<Photo[]>("backup/photos" + (after && "?after=" + after))
    if (!photos.length) return new Blob(lines, { type: "application/x-ndjson" })
    lines.push(JSON.stringify(photos) + "\n")
    after = photos.at(-1)!.id
  }
}
export function Backup() {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle")
  const download = async () => {
    if (state === "busy") return
    setState("busy")
    try {
      const url = URL.createObjectURL(await collect())
      const link = document.createElement("a")
      link.href = url
      link.download = "respaldo-tienda-" + new Date().toISOString().slice(0, 10) + ".jsonl"
      link.click()
      // El navegador necesita la dirección un momento más para empezar la descarga.
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      setState("done")
    } catch {
      setState("error")
    }
  }
  return (
    <section className="pcol">
      <h2>Copia de seguridad</h2>
      <p>
        Descarga productos, fotos, pedidos y datos de la tienda en un archivo. Tiene datos de tus
        clientes y tu cuenta bancaria: guárdalo en un lugar privado.
      </p>
      <button type="button" className="line2 press" aria-busy={state === "busy"} onClick={download}>
        {state === "busy" ? "Preparando…" : "Descargar copia"}
      </button>
      {state === "done" && <p role="status">Copia descargada.</p>}
      {state === "error" && (
        <p className="err" role="alert">
          No pudimos preparar la copia. Vuelve a intentarlo.
        </p>
      )}
    </section>
  )
}
