import { useEffect, useState, lazy, Suspense } from "react"
import {
  Box,
  Check,
  ChevronDown,
  Heart,
  Image as Photo,
  Lock,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
} from "lucide-react"
import {
  byId,
  delivery,
  imageOf,
  lineKey,
  MAX,
  money,
  subtotal,
  total,
  type Line,
  type Product,
} from "@/lib/store"
import { Like, type SaveProps } from "./catalog"
import { Button } from "./ui/button"
const Viewer = lazy(() => import("./three/viewer"))
export function Detail({
  product: p,
  start3D,
  add,
  bag,
  ...like
}: { product: Product; start3D: boolean; add: (line: Line) => void; bag: Line[] } & SaveProps) {
  const [size, setSize] = useState(p.sizes.length === 1 ? p.sizes[0] : "")
  const [model, show] = useState(start3D)
  const [error, flag] = useState(false)
  const line = { id: p.id, size, quantity: 1 }
  const current = bag.find((l) => lineKey(l) === lineKey(line))
  const full = current ? current.quantity === MAX : bag.length >= 25
  return (
    <div className="detail">
      <div className="visual">
        {model ? (
          <Suspense
            fallback={
              <div className="loading" role="status">
                Cargando modelo…
              </div>
            }
          >
            <Viewer product={p} />
          </Suspense>
        ) : (
          <img src={imageOf(p)} alt={p.name + " en " + p.color} />
        )}
        {p.shape && (
          <button className="view-mode" onClick={() => show(!model)}>
            {model ? (
              <>
                <Photo size={17} />
                Ver foto
              </>
            ) : (
              <>
                <Box size={18} />
                Ver en 3D
              </>
            )}
          </button>
        )}
      </div>
      <div className="buy">
        <div className="tone-label">
          <span>
            <i style={{ background: p.hex }} />
            {p.color} · {p.cut}
          </span>
          <Like product={p} {...like} />
        </div>
        <h2>{p.name}</h2>
        <strong className="price">{money(p.price)} CLP</strong>
        <p>{p.description}</p>
        <fieldset>
          <legend>Variante</legend>
          <div className="sizes">
            {p.sizes.map((s) => (
              <button
                key={s}
                aria-pressed={s === size}
                onClick={() => {
                  setSize(s)
                  flag(false)
                }}
              >
                {s}
              </button>
            ))}
          </div>
        </fieldset>
        {error && <p role="alert">Selecciona una variante para continuar.</p>}
        {full && <p role="alert">Alcanzaste el límite para este carrito.</p>}
        <Button className="action" disabled={full} onClick={() => (size ? add(line) : flag(true))}>
          <ShoppingBag />
          Agregar al carrito
        </Button>
        <details>
          <summary>
            Especificaciones <ChevronDown />
          </summary>
          <p>{p.fabric}</p>
        </details>
        <details>
          <summary>
            Información del producto <ChevronDown />
          </summary>
          <p>Variantes disponibles: {p.sizes.join(", ")}. Características orientativas de catálogo.</p>
        </details>
      </div>
    </div>
  )
}
export function Empty({ favorites = false, browse }: { favorites?: boolean; browse: () => void }) {
  const Icon = favorites ? Heart : ShoppingBag
  return (
    <div className="empty">
      <Icon size={34} strokeWidth={1.5} />
      <p>{favorites ? "Todavía no guardaste productos." : "Tu carrito está vacío."}</p>
      <Button className="action" onClick={browse}>
        Explorar catálogo
      </Button>
    </div>
  )
}
export function Totals({ bag }: { bag: Line[] }) {
  return (
    <div className="totals">
      <div>
        Subtotal<span>{money(subtotal(bag))}</span>
      </div>
      <div>
        Envío estimado<span>{delivery(bag) ? money(delivery(bag)) : "Gratis"}</span>
      </div>
      <div>
        Total<span>{money(total(bag))} CLP</span>
      </div>
    </div>
  )
}
export function Bag({
  bag,
  update,
  proceed,
  browse,
}: {
  bag: Line[]
  update: (line: Line, n: number) => void
  proceed: () => void
  browse: () => void
}) {
  if (!bag.length) return <Empty browse={browse} />
  return (
    <>
      <p className="shipping">
        <Truck size={20} />
        {delivery(bag)
          ? "Te faltan " + money(80000 - subtotal(bag)) + " para envío gratis."
          : "Tu envío es gratis."}
      </p>
      {bag.map((line) => {
        const product = byId(line.id)!
        return (
          <div className="bag-row" key={lineKey(line)}>
            <div className="thumb">
              <img alt="" src={imageOf(product)} />
            </div>
            <div>
              <b>{product.name}</b>
              <small>
                {product.color} · {line.size}
              </small>
              <div className="stepper">
                <button
                  aria-label={"Quitar unidad de " + product.name}
                  disabled={line.quantity === 1}
                  onClick={() => update(line, line.quantity - 1)}
                >
                  <Minus size={15} />
                </button>
                <span>{line.quantity}</span>
                <button
                  aria-label={"Sumar unidad de " + product.name}
                  disabled={line.quantity === MAX}
                  onClick={() => update(line, line.quantity + 1)}
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>
            <div>
              <strong>{money(line.quantity * product.price)}</strong>
              <button
                className="icon"
                aria-label={"Eliminar " + product.name}
                onClick={() => update(line, 0)}
              >
                <Trash2 />
              </button>
            </div>
          </div>
        )
      })}
      <Totals bag={bag} />
      <Button className="action" onClick={proceed}>
        Finalizar compra
      </Button>
      <button className="text-link" onClick={browse}>
        Seguir comprando
      </button>
    </>
  )
}
export function Checkout({ bag, back }: { bag: Line[]; back: () => void }) {
  const [state, set] = useState<"idle" | "loading" | "preview" | "error" | "finished">("idle")
  const submit = async () => {
    set("loading")
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: bag }),
      })
      const data = await response.json()
      if (response.ok && data.preview) {
        set("preview")
        return
      }
      if (response.ok && data.url) {
        window.location.assign(data.url)
        return
      }
      set("error")
    } catch {
      set("error")
    }
  }
  if (state === "finished")
    return (
      <div className="empty">
        <Check size={38} />
        <h3>Simulación completada</h3>
        <p>El carrito sigue guardado. No se hizo ningún cobro ni se generó un pedido.</p>
        <Button className="action" onClick={back}>
          Volver al carrito
        </Button>
      </div>
    )
  return (
    <div className="checkout">
      <p className="shipping">
        <Lock size={18} />
        Mercado Pago · Entorno de prueba
      </p>
      {bag.map((line) => (
        <div className="summary-row" key={lineKey(line)}>
          {byId(line.id)!.name} · {line.size}
          <span>× {line.quantity}</span>
        </div>
      ))}
      <Totals bag={bag} />
      <p className="sub">Vista previa de compra. Los productos y el envío son de muestra.</p>
      {state === "error" && (
        <p role="alert">No pudimos conectar al servicio de pagos. Vuelve a intentarlo.</p>
      )}
      {state === "preview" ? (
        <>
          <p role="status">
            Mercado Pago aún no tiene credenciales de prueba. Puedes simular el último paso sin ingresar
            datos.
          </p>
          <Button className="action" onClick={() => set("finished")}>
            Simular compra sin cobro
          </Button>
        </>
      ) : (
        <Button className="action" onClick={submit} disabled={state === "loading"}>
          {state === "loading" ? "Verificando…" : "Continuar con Mercado Pago"}
        </Button>
      )}
      <button className="text-link" onClick={back}>
        Volver al carrito
      </button>
    </div>
  )
}
export function PaymentResult({ back }: { back: () => void }) {
  const [message, set] = useState("Verificando con Mercado Pago…")
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const id = params.get("payment_id")
    if (!id || !/^\d+$/.test(id)) {
      set("No se confirmó un pago. Tu carrito sigue guardado.")
      return
    }
    fetch("/api/payment?id=" + id + "&ref=" + encodeURIComponent(params.get("ref") || ""))
      .then((r) => r.json())
      .then((data) =>
        set(
          data.status === "approved"
            ? "Mercado Pago confirmó el pago de prueba."
            : "El pago todavía no está aprobado.",
        ),
      )
      .catch(() => set("No se pudo verificar el estado del pago."))
  }, [])
  return (
    <div className="empty">
      <p role="status">{message}</p>
      <Button className="action" onClick={back}>
        Volver a la tienda
      </Button>
    </div>
  )
}
