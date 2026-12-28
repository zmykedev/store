import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"
import { money } from "@/lib/store"
import { shrink } from "./photo"

type Supplier = { url: string; cost: number; minDays: number | null; maxDays: number | null }
type SavedVariant = {
  id: string
  name: string
  price: number
  stock: number | null
  supplier: Supplier | null
}
type Category = { id: string; name: string }
type SavedProduct = {
  id: string
  name: string
  category: string
  description: string
  details: string
  visible: boolean
  photos: string[]
  variants: SavedVariant[]
}
type Data = { categories: Category[]; products: SavedProduct[] }

class Problem extends Error {
  constructor(
    readonly status: number,
    message?: string,
  ) {
    super(message ?? "No pudimos guardar el cambio. Vuelve a intentarlo.")
  }
}
async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const file = body instanceof Blob
  const response = await fetch("/api/admin/" + path, {
    method,
    cache: "no-store",
    headers: file || method === "GET" ? {} : { "Content-Type": "application/json" },
    body: file ? body : body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null)
  if (response?.ok) return (await response.json()) as T
  const { message } = ((await response?.json().catch(() => null)) ?? {}) as { message?: string }
  throw new Problem(response?.status ?? 0, message)
}
/** Acepta "14.990" y "14990". Lo que no entiende lo envía tal cual, para que el servidor lo rechace. */
const numberOf = (text: string) => {
  const clean = text.trim().replace(/^\$\s*/, "")
  if (!clean) return null
  return /^(\d+|\d{1,3}(\.\d{3})+)$/.test(clean) ? Number(clean.replaceAll(".", "")) : clean
}
const textOf = (value?: number | null) => (value === null || value === undefined ? "" : String(value))

const draftOf = (v?: SavedVariant) => ({
  key: v?.id ?? crypto.randomUUID(),
  id: v?.id,
  name: v?.name ?? "",
  price: textOf(v?.price),
  stock: textOf(v?.stock),
  url: v?.supplier?.url ?? "",
  cost: textOf(v?.supplier?.cost),
  minDays: textOf(v?.supplier?.minDays),
  maxDays: textOf(v?.supplier?.maxDays),
})
type Draft = ReturnType<typeof draftOf>
const formOf = (p?: SavedProduct) => ({
  name: p?.name ?? "",
  category: p?.category ?? "",
  description: p?.description ?? "",
  details: p?.details ?? "",
  visible: p?.visible ?? false,
  variants: p ? p.variants.map(draftOf) : [draftOf()],
})
const stockText = (stock: string) =>
  stock.trim() === "" ? "sin límite de stock" : stock.trim() === "0" ? "agotada" : stock + " en stock"

function VariantFields({
  draft,
  change,
  remove,
}: {
  draft: Draft
  change: (part: Partial<Draft>) => void
  remove?: () => void
}) {
  const field = (
    key: "name" | "price" | "stock" | "url" | "cost" | "minDays" | "maxDays",
    label: string,
  ) => (
    <label className="fld">
      <span>{label}</span>
      <input
        inputMode={key === "name" ? "text" : key === "url" ? "url" : "numeric"}
        value={draft[key]}
        onChange={(e) => change({ [key]: e.target.value })}
      />
    </label>
  )
  const price = numberOf(draft.price)
  return (
    <details className="variant" open={!draft.id}>
      <summary>
        <b>{draft.name || "Variante nueva"}</b>
        <span>
          {typeof price === "number" ? money(price) + ", " : ""}
          {stockText(draft.stock)}
        </span>
      </summary>
      <div className="form">
        {field("name", "Nombre de la variante, como color o talla")}
        <div className="pair">
          {field("price", "Precio con IVA")}
          {field("stock", "Stock")}
        </div>
        <p className="note">
          Deja el stock vacío si pides el producto al proveedor por cada venta. Con 0 aparece agotado.
        </p>
        <fieldset className="form">
          <legend>Proveedor (solo lo ves tú)</legend>
          {field("url", "Enlace del producto")}
          {field("cost", "Costo en pesos")}
          <div className="pair">
            {field("minDays", "Días mínimos de entrega")}
            {field("maxDays", "Días máximos de entrega")}
          </div>
        </fieldset>
        {remove && (
          <button type="button" className="lnk" onClick={remove}>
            Quitar esta variante
          </button>
        )}
      </div>
    </details>
  )
}

function Photos({
  product,
  run,
}: {
  product: SavedProduct
  run: (action: () => Promise<unknown>) => Promise<boolean>
}) {
  const [progress, setProgress] = useState("")
  const upload = async (files: File[]) => {
    await run(async () => {
      try {
        for (const [i, file] of files.entries()) {
          setProgress(`Subiendo foto ${i + 1} de ${files.length}…`)
          const small = await shrink(file).catch(() => {
            throw new Problem(415, `No pudimos leer la foto ${file.name}. Prueba con una JPG o PNG.`)
          })
          await call("photos?product=" + encodeURIComponent(product.id), "POST", small)
        }
      } finally {
        setProgress("")
      }
    })
  }
  return (
    <section className="form">
      <h3>Fotos</h3>
      {product.photos.length > 0 && (
        <ul className="photos">
          {product.photos.map((id, i) => (
            <li key={id}>
              <img src={"/fotos/" + id} alt={"Foto " + (i + 1)} />
              {i === 0 ? (
                <span>Principal</span>
              ) : (
                <button
                  type="button"
                  className="lnk"
                  aria-label={"Usar la foto " + (i + 1) + " como principal"}
                  onClick={() => run(() => call("photos/" + id + "/first", "POST", {}))}
                >
                  Usar primero
                </button>
              )}
              <button
                type="button"
                className="lnk"
                aria-label={"Borrar la foto " + (i + 1)}
                onClick={() => run(() => call("photos/" + id, "DELETE"))}
              >
                Borrar
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="fld">
        <span>Agregar fotos</span>
        <input
          type="file"
          accept="image/*"
          multiple
          disabled={!!progress}
          onChange={(e) => {
            const files = [...(e.target.files ?? [])]
            e.target.value = ""
            if (files.length) void upload(files)
          }}
        />
      </label>
      <p className="note" role="status">
        {progress || "Puedes elegir varias. La primera es la que se ve en la tienda."}
      </p>
    </section>
  )
}

function Editor({
  product,
  categories,
  run,
  saved,
  back,
}: {
  product?: SavedProduct
  categories: Category[]
  run: (action: () => Promise<unknown>) => Promise<boolean>
  saved: (id: string) => void
  back: () => void
}) {
  const [form, setForm] = useState(() => formOf(product))
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const change = (part: Partial<typeof form>) => {
    setForm((old) => ({ ...old, ...part }))
    setDirty(true)
    setDone(false)
  }
  const changeVariant = (key: string, part: Partial<Draft>) =>
    change({ variants: form.variants.map((v) => (v.key === key ? { ...v, ...part } : v)) })
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    let id = ""
    const good = await run(async () => {
      const variants = form.variants.map((v) => {
        const before = product?.variants.find((old) => old.id === v.id)
        const supplied = [v.url, v.cost, v.minDays, v.maxDays].some((text) => text.trim())
        return {
          id: v.id,
          name: v.name,
          price: numberOf(v.price),
          // Solo si cambió aquí: un pedido pudo descontar stock mientras tanto.
          stock: before && textOf(before.stock) === v.stock.trim() ? undefined : numberOf(v.stock),
          supplier: supplied
            ? {
                url: v.url,
                cost: numberOf(v.cost),
                minDays: numberOf(v.minDays),
                maxDays: numberOf(v.maxDays),
              }
            : null,
        }
      })
      id = (await call<{ id: string }>("products", "POST", { ...form, id: product?.id, variants })).id
    })
    setBusy(false)
    if (!good) return
    setDirty(false)
    setDone(true)
    saved(id)
  }
  // Al guardar, las variantes nuevas reciben su identificador.
  useEffect(() => {
    if (product && !dirty) setForm(formOf(product))
  }, [product, dirty])
  return (
    <div className="pcol">
      <button type="button" className="lnk" onClick={back}>
        {dirty ? "Volver sin guardar" : "Volver a la lista"}
      </button>
      <h2>{product ? product.name : "Producto nuevo"}</h2>
      <form className="form" onSubmit={submit} noValidate>
        <label className="fld">
          <span>Nombre</span>
          <input value={form.name} onChange={(e) => change({ name: e.target.value })} />
        </label>
        <label className="fld">
          <span>Categoría</span>
          <select value={form.category} onChange={(e) => change({ category: e.target.value })}>
            <option value="">Elige una categoría</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="fld">
          <span>Descripción</span>
          <textarea
            rows={4}
            value={form.description}
            onChange={(e) => change({ description: e.target.value })}
          />
        </label>
        <label className="fld">
          <span>Medidas y detalles</span>
          <textarea
            rows={3}
            value={form.details}
            onChange={(e) => change({ details: e.target.value })}
          />
        </label>
        <h3>Variantes</h3>
        <div>
          {form.variants.map((v) => (
            <VariantFields
              key={v.key}
              draft={v}
              change={(part) => changeVariant(v.key, part)}
              remove={
                form.variants.length > 1
                  ? () => change({ variants: form.variants.filter((old) => old !== v) })
                  : undefined
              }
            />
          ))}
        </div>
        <button
          type="button"
          className="line2 press"
          onClick={() => change({ variants: [...form.variants, draftOf()] })}
        >
          Agregar variante
        </button>
        <label className="check">
          <input
            type="checkbox"
            checked={form.visible}
            onChange={(e) => change({ visible: e.target.checked })}
          />
          <span>Mostrar en la tienda</span>
        </label>
        <button type="submit" className="go press" aria-busy={busy}>
          {busy ? "Guardando…" : "Guardar producto"}
        </button>
        <p className="note" role="status">
          {done ? "Producto guardado." : ""}
        </p>
      </form>
      {product ? (
        <Photos product={product} run={run} />
      ) : (
        <p className="note">Guarda el producto para agregar sus fotos.</p>
      )}
    </div>
  )
}

function CategoryRow({
  category,
  run,
}: {
  category?: Category
  run: (action: () => Promise<unknown>) => Promise<boolean>
}) {
  const [name, setName] = useState(category?.name ?? "")
  const save = async (e: FormEvent) => {
    e.preventDefault()
    const good = await run(() => call("categories", "POST", { id: category?.id, name }))
    if (good && !category) setName("")
  }
  return (
    <form className="row" onSubmit={save} noValidate>
      <label className="fld">
        <span className={category && "sr-only"}>
          {category ? "Nombre de " + category.name : "Categoría nueva"}
        </span>
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <button
        type="submit"
        className="line2 press"
        aria-label={category && "Guardar " + category.name}
        disabled={name.trim() === (category?.name ?? "")}
      >
        {category ? "Guardar" : "Crear"}
      </button>
    </form>
  )
}

const summaryOf = (p: SavedProduct) => {
  const gone = p.variants.filter((v) => v.stock === 0).length
  return [
    p.visible ? "Visible" : "Oculto",
    !p.photos.length && "sin fotos",
    gone > 0 &&
      (gone === p.variants.length
        ? "agotado"
        : gone + (gone === 1 ? " variante agotada" : " variantes agotadas")),
  ]
    .filter(Boolean)
    .join(", ")
}
/** Productos y categorías de la tienda. `expired` se llama si la sesión ya no vale. */
export function ProductsAdmin({ expired }: { expired: () => void }) {
  const [data, setData] = useState<Data | null>(null)
  // null muestra la lista y "" un producto nuevo.
  const [editing, setEditing] = useState<string | null>(null)
  const [error, setError] = useState("")
  const alert = useRef<HTMLParagraphElement>(null)
  const load = useCallback(async () => setData(await call<Data>("catalog")), [])
  /** Ejecuta un cambio, vuelve a leer los datos y muestra el error si algo falla. */
  const run = useCallback(
    async (action: () => Promise<unknown>) => {
      setError("")
      let good = true
      try {
        await action()
      } catch (problem) {
        good = false
        if ((problem as Problem).status === 401) expired()
        setError((problem as Problem).message)
      }
      try {
        await load()
      } catch (problem) {
        if ((problem as Problem).status === 401) expired()
        else if (good) setError("No pudimos leer los productos. Vuelve a intentarlo.")
      }
      return good
    },
    [expired, load],
  )
  useEffect(() => {
    void run(async () => {})
  }, [run])
  useEffect(() => {
    if (error) alert.current?.scrollIntoView({ block: "center" })
  }, [error])
  const message = error && (
    <p className="err" role="alert" ref={alert}>
      {error}
    </p>
  )
  if (!data)
    return error ? (
      <div className="pcol">
        {message}
        <button type="button" className="line2 press" onClick={() => run(async () => {})}>
          Reintentar
        </button>
      </div>
    ) : (
      <p role="status">Cargando productos…</p>
    )
  if (editing !== null)
    return (
      <div className="goods">
        <Editor
          product={data.products.find((p) => p.id === editing)}
          categories={data.categories}
          run={run}
          saved={setEditing}
          back={() => {
            setError("")
            setEditing(null)
          }}
        />
        {message}
      </div>
    )
  return (
    <div className="goods pcol">
      <h2>Productos</h2>
      {message}
      {data.products.length > 0 ? (
        <ul className="goods-list">
          {data.products.map((p) => (
            <li key={p.id}>
              <img
                src={p.photos.length ? "/fotos/" + p.photos[0] : "/images/sin-foto.svg"}
                alt=""
                loading="lazy"
              />
              <div>
                <b>{p.name}</b>
                <span>{summaryOf(p)}</span>
              </div>
              <button
                type="button"
                className="lnk"
                aria-label={"Editar " + p.name}
                onClick={() => setEditing(p.id)}
              >
                Editar
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p>Todavía no hay productos.</p>
      )}
      <button type="button" className="go press" onClick={() => setEditing("")}>
        Crear producto
      </button>
      <h2>Categorías</h2>
      {data.categories.map((c) => (
        <CategoryRow key={c.id + c.name} category={c} run={run} />
      ))}
      <CategoryRow run={run} />
    </div>
  )
}
