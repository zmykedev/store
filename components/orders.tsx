import { useCallback, useEffect, useRef, useState } from "react"
import { money } from "@/lib/store"
import {
  deliveries,
  nextStages,
  placeOf,
  shippedText,
  stages,
  type Order,
  type Purchase,
  type Stage,
} from "@/lib/order"
import { phone, whatsappLink } from "@/lib/terms"
import { Purchases, type Supply } from "./purchases"

/** `transfer`: mensaje con los datos bancarios, solo en pedidos confirmados. */
export type Saved = Order & {
  status: Stage
  createdAt: string
  transfer?: string
  supplies: Supply[]
  purchases: Purchase[]
}
type Filter = Stage | ""
const actions: Partial<Record<Stage, string>> = {
  confirmed: "Confirmar pedido",
  paid: "Marcar como pagado",
  shipped: "Marcar como despachado",
  cancelled: "Cancelar pedido",
}
const day = new Intl.DateTimeFormat("es-CL", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Santiago",
})

function Card({ order, moved }: { order: Saved; moved: (order: Saved) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  // Cancelar no se puede deshacer: se pide confirmarlo en el mismo lugar.
  const [asking, ask] = useState(false)
  const move = async (status: Stage) => {
    if (busy) return
    if (status === "cancelled" && !asking) return ask(true)
    setBusy(true)
    setError("")
    const response = await fetch("/api/admin/orders/" + order.number, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }).catch(() => null)
    const data = await response?.json().catch(() => null)
    if (data?.order) moved(data.order)
    if (!response?.ok)
      setError(
        response?.status === 409
          ? data?.reason === "stock"
            ? "No hay stock suficiente para confirmarlo. Revisa el stock del producto."
            : "Este pedido ya había cambiado. Mostramos su estado actual."
          : response?.status === 401
            ? "Tu sesión terminó. Recarga la página para volver a entrar."
            : "No pudimos cambiar el estado. Vuelve a intentarlo.",
      )
    ask(false)
    setBusy(false)
  }
  return (
    <article className="ord" aria-labelledby={"pedido-" + order.number}>
      <div className="sum">
        <h3 id={"pedido-" + order.number}>Pedido {order.number}</h3>
        <b>{stages[order.status]}</b>
      </div>
      <p className="note">{day.format(new Date(order.createdAt))}</p>
      <ul>
        {order.items.map((i) => (
          <li className="sum" key={i.product + i.variant}>
            <span>
              {i.quantity} x {i.product}, {i.variant}
            </span>
            <span>{money(i.quantity * i.price)}</span>
          </li>
        ))}
        <li className="sum">
          <span>Envío</span>
          <span>{order.shipping ? money(order.shipping) : "Gratis"}</span>
        </li>
        <li className="sum">
          <b>Total</b>
          <b>{money(order.total)}</b>
        </li>
      </ul>
      <p>
        {order.name}, {phone(order.phone.slice(1))}
        <br />
        {placeOf(order)}
        <br />
        Entrega: {deliveries[order.delivery].toLowerCase()}
      </p>
      <a
        className="lnk"
        href={whatsappLink(
          order.phone.replace("+", ""),
          order.transfer ??
            (order.status === "shipped"
              ? shippedText(order, order.purchases)
              : `Hola, ${order.name}. Te escribimos por tu pedido ${order.number}, de ${money(order.total)}.`),
        )}
        target="_blank"
        rel="noopener noreferrer"
      >
        {order.transfer
          ? "Enviar datos para transferir"
          : order.status === "shipped"
            ? "Avisar que va en camino"
            : "Escribir por WhatsApp"}
      </a>
      {order.status === "confirmed" && !order.transfer && (
        <p className="note">Guarda los datos de tu cuenta bancaria para enviarlos desde aquí.</p>
      )}
      {(order.status === "paid" || order.status === "shipped") && (
        <Purchases order={order} saved={moved} />
      )}
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      {asking && <p role="alert">¿Cancelar el pedido {order.number}? No se puede deshacer.</p>}
      {nextStages[order.status].length > 0 && (
        <div className="ord-acts">
          {nextStages[order.status]
            .filter((s) => !asking || s === "cancelled")
            .map((s) => (
              <button
                type="button"
                key={s}
                className={s === "cancelled" ? "line2 press" : "go press"}
                aria-busy={busy}
                onClick={() => move(s)}
              >
                {asking ? "Sí, cancelar" : actions[s]}
              </button>
            ))}
          {asking && (
            <button type="button" className="go press" onClick={() => ask(false)}>
              No, volver
            </button>
          )}
        </div>
      )}
    </article>
  )
}

/** Pedidos guardados, del más nuevo al más antiguo. */
export function Orders() {
  const [filter, setFilter] = useState<Filter>("")
  const [orders, setOrders] = useState<Saved[]>([])
  const [more, setMore] = useState(false)
  const [waiting, setWaiting] = useState(0)
  const [state, setState] = useState<"loading" | "ready" | "error">("loading")
  // Si se cambia el filtro antes de recibir la respuesta anterior, esa respuesta se descarta.
  const latest = useRef(0)
  const load = useCallback(async (status: Filter, before = 0) => {
    const turn = ++latest.current
    setState("loading")
    try {
      const response = await fetch(`/api/admin/orders?status=${status}&before=${before}`, {
        cache: "no-store",
      })
      if (!response.ok) throw Error(String(response.status))
      const data = (await response.json()) as { orders: Saved[]; more: boolean; waiting: number }
      if (turn !== latest.current) return
      setOrders((old) => (before ? [...old, ...data.orders] : data.orders))
      setMore(data.more)
      setWaiting(data.waiting)
      setState("ready")
    } catch {
      if (turn === latest.current) setState("error")
    }
  }, [])
  useEffect(() => {
    void load("")
  }, [load])
  const last = orders.at(-1)?.number
  return (
    <section className="pcol" aria-labelledby="pedidos">
      <h2 id="pedidos">Pedidos</h2>
      {waiting > 0 && (
        <p className="tag">
          {waiting === 1
            ? "Tienes 1 pedido nuevo por confirmar."
            : `Tienes ${waiting} pedidos nuevos por confirmar.`}
        </p>
      )}
      <label className="fld">
        <span>Estado</span>
        <select
          value={filter}
          onChange={(e) => {
            const next = e.target.value as Filter
            setFilter(next)
            setOrders([])
            void load(next)
          }}
        >
          <option value="">Todos</option>
          {(Object.keys(stages) as Stage[]).map((s) => (
            <option key={s} value={s}>
              {stages[s]}
            </option>
          ))}
        </select>
      </label>
      {orders.map((order) => (
        <Card
          key={order.number}
          order={order}
          moved={(next) => {
            if (order.status === "new" && next.status !== "new") setWaiting((n) => n - 1)
            setOrders((all) => all.map((o) => (o.number === next.number ? next : o)))
          }}
        />
      ))}
      {state === "loading" && <p role="status">Cargando pedidos…</p>}
      {state === "error" && (
        <>
          <p className="err" role="alert">
            No pudimos leer los pedidos.
          </p>
          <button type="button" className="go press" onClick={() => load(filter, last)}>
            Reintentar
          </button>
        </>
      )}
      {state === "ready" && !orders.length && (
        <p role="status">{filter ? "No hay pedidos en este estado." : "Todavía no hay pedidos."}</p>
      )}
      {state === "ready" && (
        <button
          type="button"
          className="lnk"
          onClick={() => {
            setOrders([])
            void load(filter)
          }}
        >
          Buscar pedidos nuevos
        </button>
      )}
      {state === "ready" && more && (
        <button type="button" className="line2 press" onClick={() => load(filter, last)}>
          Ver pedidos anteriores
        </button>
      )}
    </section>
  )
}
