import { useState } from "react"
import { plain } from "@/lib/store"
import { Problem, call } from "./admin-api"

/** Producto preparado fuera de la tienda. Las fotos van dentro del archivo, en base64. */
type Item = { name: string; category: string; photos: string[] } & Record<string, unknown>
type Known = {
  categories: { id: string; name: string }[]
  products: { id: string; name: string; photos: string[] }[]
}
const isItem = (value: unknown): value is Item => {
  const item = value as Item | null
  return (
    typeof item?.name === "string" &&
    typeof item.category === "string" &&
    Array.isArray(item.photos) &&
    item.photos.every((photo) => typeof photo === "string")
  )
}
const toBlob = (base64: string) => new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))])

/** Crea ocultos los productos del archivo. Repetir la carga no los duplica: completa las fotos que falten. */
async function load(file: File, known: Known, progress: (text: string) => void) {
  const items: unknown = await file
    .text()
    .then(JSON.parse)
    .catch(() => null)
  if (!Array.isArray(items) || !items.length || !items.every(isItem))
    throw new Problem(400, "Ese archivo no tiene productos para cargar.")
  const categories = new Map(known.categories.map((c) => [plain(c.name), c.id]))
  let created = 0
  for (const [i, { photos, ...item }] of items.entries()) {
    progress(`Cargando ${i + 1} de ${items.length}: ${item.name}`)
    try {
      const old = known.products.find((p) => plain(p.name) === plain(item.name))
      let id = old?.id
      if (!id) {
        let category = categories.get(plain(item.category))
        if (!category) {
          category = (await call<{ id: string }>("categories", "POST", { name: item.category })).id
          categories.set(plain(item.category), category)
        }
        const product = { ...item, id: undefined, category, visible: false }
        id = (await call<{ id: string }>("products", "POST", product)).id
        created++
      }
      for (const photo of photos.slice(old?.photos.length ?? 0))
        await call("photos?product=" + encodeURIComponent(id), "POST", toBlob(photo))
    } catch (error) {
      const { status = 0, message } = error as Partial<Problem>
      throw new Problem(
        status,
        `No pudimos cargar completo “${item.name}”. ${message} Puedes elegir el mismo archivo otra vez.`,
      )
    }
  }
  return created
}

export function Import({
  known,
  run,
}: {
  known: Known
  run: (action: () => Promise<unknown>) => Promise<boolean>
}) {
  const [status, setStatus] = useState("")
  const [busy, setBusy] = useState(false)
  const start = async (file: File) => {
    setBusy(true)
    let created = 0
    const good = await run(async () => {
      created = await load(file, known, setStatus)
    })
    setStatus(
      !good
        ? ""
        : created
          ? `Listo: ${created} ${created === 1 ? "producto nuevo, oculto" : "productos nuevos, ocultos"} hasta que toques “Mostrar”.`
          : "Esos productos ya estaban cargados.",
    )
    setBusy(false)
  }
  return (
    <div>
      <label className="fld">
        <span>Cargar productos desde un archivo</span>
        <input
          type="file"
          accept=".json,application/json"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ""
            if (file) void start(file)
          }}
        />
      </label>
      <p className="note" role="status">
        {status}
      </p>
    </div>
  )
}
