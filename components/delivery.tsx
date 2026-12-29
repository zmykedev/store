import { useEffect, useRef, useState, type FormEvent } from "react"
import {
  checkCustomer,
  deliveries,
  placeOf,
  type Customer,
  type CustomerErrors,
  type DeliveryKind,
  type Item,
} from "@/lib/order"
import { comunas } from "@/lib/comunas"
import { byId, money, plural, units, type Line } from "@/lib/store"
import { POLICIES } from "@/lib/terms"
import { RegionOptions } from "./catalog"

/** Lo que responde el servidor al guardar un pedido. */
export type Placed = {
  number: number
  items: Item[]
  subtotal: number
  shipping: number
  total: number
  text: string
  /** Datos para transferir, o null si la tienda todavía no los guarda. */
  transfer: string | null
  whatsapp: string
}
export type Amounts = { subtotal: number; shipping: number | null }
type Change = <K extends keyof Customer>(key: K, value: Customer[K]) => void

const fields = [
  { key: "name", label: "Nombre y apellido", autoComplete: "name" },
  { key: "phone", label: "Celular con WhatsApp", autoComplete: "tel-national", inputMode: "tel" },
  { key: "region", label: "Región" },
  { key: "comuna", label: "Comuna" },
  { key: "address", label: "Calle y número", autoComplete: "address-line1" },
  { key: "extra", label: "Departamento, casa o block (opcional)", autoComplete: "address-line2" },
] as const

const CLOSED = "Todavía no estamos recibiendo pedidos. Tu carro queda guardado."
const FAILED = "No pudimos guardar tu pedido. Revisa tu conexión y vuelve a intentarlo."
const nameOf = ({ id, size }: { id: string; size: string }) => (byId(id)?.name ?? id) + ", " + size

/** Datos de entrega y envío del pedido, sin crear una cuenta. */
export function Delivery({
  bag,
  customer,
  change,
  amounts,
  open,
  placed,
}: {
  bag: Line[]
  customer: Customer
  change: Change
  amounts: Amounts
  open: boolean
  placed: (order: Placed) => void
}) {
  const [errors, setErrors] = useState<CustomerErrors>({})
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState("")
  // Si un precio cambió, el servidor manda los montos nuevos y el cliente confirma viéndolos.
  const [quoted, setQuoted] = useState<{ bag: Line[]; region: string; amounts: Amounts }>()
  const { subtotal, shipping } =
    quoted?.bag === bag && quoted.region === customer.region ? quoted.amounts : amounts
  const total = shipping === null ? null : subtotal + shipping
  const form = useRef<HTMLFormElement>(null)
  const request = useRef<AbortController>(null)
  // El mismo pedido conserva su clave al reintentar, para no guardarlo dos veces.
  const attempt = useRef({ content: "", key: "" })
  useEffect(() => () => request.current?.abort(), [])

  const edit: Change = (key, value) => {
    change(key, value)
    setErrors((e) => ({ ...e, [key]: undefined }))
  }
  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const found = checkCustomer(customer)
    setErrors(found)
    setProblem("")
    const first = fields.find(({ key }) => found[key])
    if (first) return form.current!.querySelector<HTMLElement>(`[name="${first.key}"]`)!.focus()
    const controller = (request.current = new AbortController())
    const content = JSON.stringify({ items: bag, customer, total })
    if (attempt.current.content !== content) attempt.current = { content, key: crypto.randomUUID() }
    setBusy(true)
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request: attempt.current.key, items: bag, customer, total }),
        signal: controller.signal,
      })
      const data = await response.json().catch(() => ({}))
      if (controller.signal.aborted) return
      if (response.ok) return placed(data as Placed)
      if (data.reason === "total") {
        setQuoted({ bag, region: customer.region, amounts: data })
        setProblem(
          "El precio cambió. El total ahora es " + money(data.total) + ". Revísalo antes de pedir.",
        )
      } else if (data.reason === "productos")
        setProblem(
          "Se agotó o no queda la cantidad que pediste: " +
            data.items.map(nameOf).join("; ") +
            ". Cámbialo en tu carro.",
        )
      // 404: páginas publicadas sin el servidor de la tienda.
      else if (data.reason === "cerrado" || response.status === 404) setProblem(CLOSED)
      else if (response.status === 429)
        setProblem("Hiciste varios pedidos seguidos. Espera unos minutos y vuelve a intentarlo.")
      else setProblem(FAILED)
    } catch {
      if (!controller.signal.aborted) setProblem(FAILED)
    }
    setBusy(false)
  }
  if (!open) return <p role="status">{CLOSED}</p>
  return (
    <form ref={form} className="form" onSubmit={send} autoComplete="on" noValidate>
      {fields.map(({ key, label, ...input }) => {
        const error = errors[key]
        const shared = {
          name: key,
          value: customer[key],
          "aria-invalid": !!error,
          "aria-describedby": error ? key + "-error" : undefined,
        }
        return (
          <div className="fld" key={key}>
            <label htmlFor={"entrega-" + key}>{label}</label>
            {key === "region" ? (
              <select
                {...shared}
                id={"entrega-" + key}
                autoComplete="address-level1"
                onChange={(e) => {
                  edit("region", e.target.value)
                  edit("comuna", "")
                }}
              >
                <RegionOptions />
              </select>
            ) : key === "comuna" ? (
              <select
                {...shared}
                id={"entrega-" + key}
                autoComplete="address-level2"
                disabled={!customer.region}
                onChange={(e) => edit("comuna", e.target.value)}
              >
                <option value="">
                  {customer.region ? "Elige una comuna" : "Primero elige la región"}
                </option>
                {(comunas[customer.region] ?? []).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            ) : (
              <input
                {...shared}
                {...input}
                id={"entrega-" + key}
                onChange={(e) => edit(key, e.target.value)}
              />
            )}
            {error && (
              <span className="err" id={key + "-error"} role="alert">
                {error}
              </span>
            )}
          </div>
        )
      })}
      <fieldset className="ways">
        <legend>¿Dónde lo dejamos?</legend>
        {(Object.keys(deliveries) as DeliveryKind[]).map((kind) => (
          <label key={kind}>
            <input
              type="radio"
              name="delivery"
              value={kind}
              checked={customer.delivery === kind}
              onChange={() => edit("delivery", kind)}
            />
            {deliveries[kind]}
          </label>
        ))}
      </fieldset>
      <div>
        <div className="sum">
          <span>{plural(units(bag))}</span>
          <span>{money(subtotal)}</span>
        </div>
        <div className="sum">
          <span>Envío</span>
          <span>{shipping === null ? "Elige tu región" : shipping ? money(shipping) : "Gratis"}</span>
        </div>
      </div>
      <p className="note">
        Pagas por transferencia después de hacer el pedido. Usamos tus datos para entregarte el
        pedido: <a href={POLICIES + "#privacidad"}>privacidad</a>.
      </p>
      <div className="end">
        {problem && (
          <p role="alert" className="err">
            {problem}
          </p>
        )}
        {total !== null && (
          <div className="sum tot">
            <span>Total</span>
            <span>{money(total)}</span>
          </div>
        )}
        <button type="submit" className="go press" aria-busy={busy}>
          {busy ? "Guardando tu pedido…" : "Hacer el pedido"}
        </button>
      </div>
    </form>
  )
}

/** Confirmación escrita del pedido, con el paso que falta: enviarlo por WhatsApp. */
export function Confirmation({ order, customer }: { order: Placed; customer: Customer }) {
  const [copied, setCopied] = useState("")
  const copy = (text: string, done: string) =>
    navigator.clipboard.writeText(text).then(
      () => setCopied(done),
      () => setCopied("No pudimos copiarlo. Guarda una captura."),
    )
  return (
    <div className="pcol">
      <p>
        Guardamos tu pedido con el número <b>{order.number}</b>.{" "}
        {order.transfer
          ? "Envíalo por WhatsApp y manda el comprobante por ese chat cuando transfieras."
          : "Envíalo por WhatsApp para que la tienda lo confirme y te mande los datos para transferir."}
      </p>
      <a className="go press" href={order.whatsapp} target="_blank" rel="noopener noreferrer">
        Enviar por WhatsApp
      </a>
      {order.transfer && (
        <div>
          <b>Datos para transferir {money(order.total)}</b>
          <p className="acct">{order.transfer}</p>
          <p>Escribe «Pedido {order.number}» en el comentario.</p>
          <button
            type="button"
            className="lnk"
            onClick={() => copy(order.transfer!, "Datos para transferir copiados.")}
          >
            Copiar los datos para transferir
          </button>
        </div>
      )}
      <div>
        {order.items.map((i) => (
          <div className="sum" key={i.product + i.variant}>
            <span>
              {i.quantity} x {i.product}, {i.variant}
            </span>
            <span>{money(i.quantity * i.price)}</span>
          </div>
        ))}
        <div className="sum">
          <span>Envío</span>
          <span>{order.shipping ? money(order.shipping) : "Gratis"}</span>
        </div>
      </div>
      <div className="sum tot">
        <span>Total</span>
        <span>{money(order.total)}</span>
      </div>
      <p>
        <b>Entrega</b>
        <br />
        {customer.name}, {placeOf(customer)}. {deliveries[customer.delivery]}.
      </p>
      <button type="button" className="lnk" onClick={() => copy(order.text, "Detalle copiado.")}>
        Copiar el detalle
      </button>
      <p className="note" role="status">
        {copied}
      </p>
    </div>
  )
}
