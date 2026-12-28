import {
  byId,
  imageOf,
  limitOf,
  lineImage,
  priceOf,
  lineKey,
  money,
  suggest,
  type Line,
  type Product,
} from "@/lib/store"
import type { Terms } from "@/lib/terms"
import type { Amounts } from "./delivery"

export function Steps({ now }: { now: string }) {
  return (
    <ol className="steps">
      {["Carro", "Entrega", "WhatsApp"].map((name) => (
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
  quiet = false,
  children,
}: {
  href?: string
  close: () => void
  quiet?: boolean
  children: string
}) {
  const style = quiet ? "line2 press" : "go press"
  return href ? (
    <a className={style} href={href}>
      {children}
    </a>
  ) : (
    <button type="button" className={style} onClick={close}>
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
  amounts: { subtotal: sub, shipping: cost },
  terms,
}: {
  bag: Line[]
  update: (line: Line, n: number) => void
  add: (product: Product) => void
  close: () => void
  catalog?: string
  proceed: () => void
  amounts: Amounts
  terms?: Pick<Terms, "shipping">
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
  const freeFrom = terms?.shipping?.freeFrom ?? null
  const ideas = freeFrom === null ? [] : suggest(bag, freeFrom)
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
      {freeFrom !== null && (
        <div>
          <p className="mis">
            {sub < freeFrom
              ? "Te faltan " + money(freeFrom - sub) + " para el envío gratis."
              : "Tu envío es gratis."}
          </p>
          <div className="meter">
            <i style={{ transform: "scaleX(" + Math.min(1, sub / freeFrom) + ")" }} />
          </div>
        </div>
      )}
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
        <span>{cost === null ? "Por confirmar" : cost ? money(cost) : "Gratis"}</span>
      </div>
      <div className="end">
        <div className="sum tot">
          <span>Total</span>
          <span>{money(sub + (cost ?? 0))}</span>
        </div>
        <button type="button" className="go press" onClick={proceed}>
          Continuar con la compra
        </button>
      </div>
    </div>
  )
}
