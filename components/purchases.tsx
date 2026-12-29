import { useState, type FormEvent } from "react"
import { money } from "@/lib/store"
import type { Purchase } from "@/lib/order"
import { call, Problem } from "./admin-api"
import type { Saved } from "./orders"

/** Lo que hay que comprar para un pedido. `url` y `cost` son null si el producto no tiene proveedor guardado. */
export type Supply = {
  product: string
  variant: string
  quantity: number
  url: string | null
  cost: number | null
}
const blank = { supplierOrder: "", tracking: "", cost: "" }

/** Qué comprar en AliExpress para un pedido pagado, y las compras ya hechas con su seguimiento. */
export function Purchases({ order, saved }: { order: Saved; saved: (order: Saved) => void }) {
  const [form, setForm] = useState<typeof blank | null>(null)
  const [editing, setEditing] = useState(false)
  const [removing, setRemoving] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const open = (purchase?: Purchase) => {
    setEditing(!!purchase)
    setForm(
      purchase
        ? {
            supplierOrder: purchase.supplierOrder,
            tracking: purchase.tracking ?? "",
            cost: String(purchase.cost ?? ""),
          }
        : blank,
    )
    setRemoving("")
    setError("")
  }
  const send = async (method: "POST" | "DELETE", body: unknown) => {
    if (busy) return
    setBusy(true)
    setError("")
    try {
      const data = await call<{ order: Saved }>(`orders/${order.number}/purchases`, method, body)
      // El mensaje para transferir no se usa después de pagar, así que el pedido se reemplaza completo.
      saved(data.order)
      setForm(null)
      setRemoving("")
    } catch (e) {
      const { status, message } = e as Problem
      setError(status === 401 ? "Tu sesión terminó. Recarga la página para volver a entrar." : message)
    }
    setBusy(false)
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const cost = form!.cost.replace(/[$.\s]/g, "")
    void send("POST", { ...form, cost: cost ? Number(cost) : null })
  }
  const field = (key: keyof typeof blank, label: string, hint?: string) => (
    <label className="fld">
      <span>{label}</span>
      <input
        value={form![key]}
        readOnly={editing && key === "supplierOrder"}
        inputMode={key === "cost" ? "numeric" : undefined}
        autoComplete="off"
        autoCapitalize="none"
        onChange={(e) => setForm({ ...form!, [key]: e.target.value })}
      />
      {hint && <span className="note">{hint}</span>}
    </label>
  )
  return (
    <section className="ord-buy" aria-label={"Compra para el pedido " + order.number}>
      <h4>Comprar en AliExpress</h4>
      <ul>
        {order.supplies.map((s) => (
          <li key={s.product + s.variant}>
            {s.quantity} x {s.product}, {s.variant}
            {s.url ? (
              <>
                {" "}
                ({money(s.cost! * s.quantity)}){" "}
                <a className="lnk" href={s.url} target="_blank" rel="noopener noreferrer">
                  Abrir en AliExpress
                </a>
              </>
            ) : (
              <span className="note"> No tiene enlace del proveedor. Agrégalo en Productos.</span>
            )}
          </li>
        ))}
      </ul>
      {order.purchases.map((p) => (
        <div key={p.supplierOrder}>
          <p>
            Compra {p.supplierOrder}
            {p.cost !== null && `, ${money(p.cost)}`}
            <br />
            {p.tracking ? `Seguimiento: ${p.tracking}` : "Todavía sin código de seguimiento."}
          </p>
          {removing === p.supplierOrder ? (
            <div className="ord-acts">
              <button
                type="button"
                className="line2 press"
                aria-busy={busy}
                onClick={() => send("DELETE", { supplierOrder: p.supplierOrder })}
              >
                Sí, quitar
              </button>
              <button type="button" className="go press" onClick={() => setRemoving("")}>
                No, volver
              </button>
            </div>
          ) : (
            <div className="ord-acts">
              <button type="button" className="lnk" onClick={() => open(p)}>
                {p.tracking ? "Editar compra" : "Agregar seguimiento"}
              </button>
              <button
                type="button"
                className="lnk"
                onClick={() => {
                  setForm(null)
                  setRemoving(p.supplierOrder)
                }}
              >
                Quitar compra
              </button>
            </div>
          )}
        </div>
      ))}
      {form ? (
        <form className="form" onSubmit={submit} noValidate>
          {field("supplierOrder", "Número de la compra en AliExpress")}
          {field("tracking", "Código de seguimiento", "Puedes agregarlo después.")}
          {field("cost", "Lo que pagaste, en pesos", "Opcional. Solo lo ves tú.")}
          <div className="ord-acts">
            <button type="submit" className="go press" aria-busy={busy}>
              {busy ? "Guardando…" : "Guardar compra"}
            </button>
            <button type="button" className="line2 press" onClick={() => setForm(null)}>
              Cerrar
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className="lnk" onClick={() => open()}>
          {order.purchases.length ? "Anotar otra compra" : "Anotar la compra"}
        </button>
      )}
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
