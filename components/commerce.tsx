import { useEffect, useRef, useState, type FormEvent } from "react"
import {
  FREE_FROM,
  byId,
  delivery,
  imageOf,
  limitOf,
  lineImage,
  priceOf,
  lineKey,
  money,
  plural,
  subtotal,
  suggest,
  total,
  units,
  type Account,
  type AccountErrors,
  type Line,
  type Product,
} from "@/lib/store"
import { RegionOptions } from "./catalog"

export type FormProps = {
  form: Account
  errors: AccountErrors
  busy: boolean
  change: (key: keyof Account, value: string) => void
  submit: () => void
}
const fields = [
  { key: "nombre", label: "Nombre", autoComplete: "name" },
  { key: "correo", label: "Correo", autoComplete: "email", inputMode: "email" },
  { key: "region", label: "Región" },
  { key: "clave", label: "Contraseña", autoComplete: "new-password", type: "password" },
] as const
export function RegisterForm({ form, errors, busy, change, submit }: FormProps) {
  const send = (e: FormEvent) => {
    e.preventDefault()
    submit()
  }
  return (
    <form className="form" onSubmit={send} autoComplete="on" noValidate>
      {fields.map(({ key, label, ...input }) => (
        <label className="fld" key={key}>
          <span>{label}</span>
          {key === "region" ? (
            <select
              name={key}
              value={form.region}
              aria-invalid={!!errors.region}
              onChange={(e) => change(key, e.target.value)}
            >
              <RegionOptions />
            </select>
          ) : (
            <input
              {...input}
              name={key}
              value={form[key]}
              aria-invalid={!!errors[key]}
              onChange={(e) => change(key, e.target.value)}
            />
          )}
          {errors[key] && (
            <span className="err" role="alert">
              {errors[key]}
            </span>
          )}
        </label>
      ))}
      <button type="submit" className="go press" aria-busy={busy}>
        {busy ? "Creando cuenta…" : "Crear cuenta"}
      </button>
    </form>
  )
}
export function Register({ user, ...form }: FormProps & { user: string }) {
  return (
    <section id="registro" className="regf">
      <div className="w reg">
        <div>
          <h2>Regístrate y compra.</h2>
          <p>Con tu cuenta terminas la compra. Pedimos cuatro datos.</p>
        </div>
        <div className="sheet">
          {user ? (
            <div className="pcol">
              <h3>Hola, {user}.</h3>
              <p>Tu cuenta está lista. Ya puedes comprar.</p>
              <a className="go press" href="#productos">
                Ver productos
              </a>
            </div>
          ) : (
            <RegisterForm {...form} />
          )}
        </div>
      </div>
    </section>
  )
}
export function Steps({ now, registered }: { now: string; registered: boolean }) {
  return (
    <ol className="steps">
      {["Carro", "Registro", "Pago"]
        .filter((name) => name !== "Registro" || !registered)
        .map((name) => (
          <li className="st" key={name} aria-current={name === now ? "step" : undefined}>
            {name}
          </li>
        ))}
    </ol>
  )
}
/** Botón para volver a comprar: cierra el panel o, si la página no tiene el catálogo, lleva a la tienda. */
export function Leave({
  href,
  close,
  children,
}: {
  href?: string
  close: () => void
  children: string
}) {
  return href ? (
    <a className="go press" href={href}>
      {children}
    </a>
  ) : (
    <button type="button" className="go press" onClick={close}>
      {children}
    </button>
  )
}
export function Bag({
  bag,
  update,
  add,
  close,
  catalog,
  proceed,
  registered,
}: {
  bag: Line[]
  update: (line: Line, n: number) => void
  add: (product: Product) => void
  close: () => void
  catalog?: string
  proceed: () => void
  registered: boolean
}) {
  if (!bag.length)
    return (
      <div className="pcol">
        <p>Tu carro está vacío. Elige un producto y toca “Agregar al carro”.</p>
        <Leave href={catalog} close={close}>
          Ver productos
        </Leave>
      </div>
    )
  const ideas = suggest(bag)
  const sub = subtotal(bag)
  const cost = delivery(bag)
  return (
    <div className="pcol">
      {bag.map((line) => {
        const product = byId(line.id)!
        // Un par y un pack se llaman igual: el lector de pantalla necesita la opción y las tallas.
        const label = product.page ? product.name + ", " + line.size : product.name
        return (
          <div className="line" key={lineKey(line)}>
            <img src={lineImage(line)} alt="" />
            <div className="lname">
              <b>{product.name}</b>
              <span>{line.size}</span>
              <b>{money(line.quantity * priceOf(line))}</b>
              <button
                type="button"
                className="lnk"
                aria-label={"Eliminar del carro: " + product.name + ", " + line.size}
                onClick={() => update(line, 0)}
              >
                Eliminar
              </button>
            </div>
            <div className="qty">
              <button
                type="button"
                aria-label={"Quitar uno: " + label}
                onClick={() => update(line, line.quantity - 1)}
              >
                −
              </button>
              <span>{line.quantity}</span>
              <button
                type="button"
                aria-label={"Agregar uno: " + label}
                disabled={line.quantity >= limitOf(line)}
                onClick={() => update(line, line.quantity + 1)}
              >
                +
              </button>
            </div>
          </div>
        )
      })}
      <div>
        <p className="mis">
          {cost
            ? "Te faltan " + money(FREE_FROM - sub) + " para el envío gratis."
            : "Tu envío es gratis."}
        </p>
        <div className="meter">
          <i style={{ transform: "scaleX(" + Math.min(1, sub / FREE_FROM) + ")" }} />
        </div>
      </div>
      {ideas.length > 0 && (
        <div className="sugs">
          <b>Puedes sumar</b>
          {ideas.map(({ product, free }) => (
            <div className="sug" key={product.id}>
              <img src={imageOf(product)} alt="" />
              <div className="lname">
                <b>{product.name}</b>
                <span>{money(product.price)}</span>
                {free && <span className="tip">Con este, el envío es gratis</span>}
              </div>
              <button
                type="button"
                className="plus press"
                aria-label={"Sumar al carro: " + product.name}
                onClick={() => add(product)}
              >
                Agregar
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="sum">
        <span>Subtotal</span>
        <span>{money(sub)}</span>
      </div>
      <div className="sum">
        <span>Envío</span>
        <span>{cost ? money(cost) : "Gratis"}</span>
      </div>
      <div className="end">
        <div className="sum tot">
          <span>Total</span>
          <span>{money(total(bag))}</span>
        </div>
        <button type="button" className="go press" onClick={proceed}>
          {registered ? "Ir a pagar" : "Continuar con la compra"}
        </button>
      </div>
    </div>
  )
}
/** El servidor responde con una vista previa o con la URL de Mercado Pago (entorno de prueba). */
export function Checkout({
  bag,
  region,
  mail,
  done,
}: {
  bag: Line[]
  region: string
  mail: string
  done: () => void
}) {
  const [state, set] = useState<"idle" | "loading" | "error">("idle")
  const request = useRef<AbortController>(null)
  useEffect(() => () => request.current?.abort(), [])
  const pay = async () => {
    if (state === "loading") return
    const controller = (request.current = new AbortController())
    set("loading")
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: bag }),
        signal: controller.signal,
      })
      if (controller.signal.aborted) return
      // Sin el Worker (p. ej. solo páginas estáticas en Netlify) no hay cobro posible: termina la demostración.
      if (response.status === 404) return done()
      const data = await response.json()
      if (controller.signal.aborted) return
      if (response.ok && data.preview) return done()
      if (response.ok && data.url) return window.location.assign(data.url)
      set("error")
    } catch {
      if (!controller.signal.aborted) set("error")
    }
  }
  return (
    <div className="pcol">
      <div className="sum">
        <span>Compra</span>
        <span>{plural(units(bag))}</span>
      </div>
      <div className="sum">
        <span>Envío a</span>
        <span>{region}</span>
      </div>
      <div className="sum">
        <span>Correo</span>
        <span>{mail}</span>
      </div>
      <div className="sum">
        <span>Medio de pago</span>
        <span>Ejemplo, por definir</span>
      </div>
      <div className="sum tot">
        <span>Total</span>
        <span>{money(total(bag))}</span>
      </div>
      {state === "error" && (
        <p role="alert" className="err">
          No pudimos conectar al servicio de pagos. Vuelve a intentarlo.
        </p>
      )}
      <button type="button" className="go press" aria-busy={state === "loading"} onClick={pay}>
        {state === "loading" ? "Procesando…" : "Confirmar compra de ejemplo"}
      </button>
      <p className="note">Es una demostración: no se cobra nada.</p>
    </div>
  )
}
export function PaymentResult({ back }: { back: () => void }) {
  const [message, set] = useState("Verificando con Mercado Pago…")
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const id = params.get("payment_id")
    if (!id || !/^\d+$/.test(id)) {
      set("No se confirmó un pago. Tu carro sigue guardado.")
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
    <div className="pcol">
      <p role="status">{message}</p>
      <button type="button" className="go press" onClick={back}>
        Volver a la tienda
      </button>
    </div>
  )
}
