import type { Ref } from "react"
import { byId, imageOf, money, plural, subtotal, units, type Line } from "@/lib/store"

export function CartIcon({ size = 26 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2.5 4h2.3l2.3 11h10.8l2.1-7.8H5.6" />
      <circle cx="8.6" cy="19.3" r="1.3" />
      <circle cx="16.4" cy="19.3" r="1.3" />
    </svg>
  )
}
export function Stepper({
  label,
  value,
  suffix,
  less,
  more,
}: {
  label: string
  value: number
  suffix?: string
  less: { label: string; disabled?: boolean; act: () => void }
  more: { label: string; disabled?: boolean; act: () => void }
}) {
  return (
    <div className="stp" role="group" aria-label={label}>
      <button
        type="button"
        className="press"
        aria-label={less.label}
        disabled={less.disabled}
        onClick={less.act}
      >
        −
      </button>
      <span aria-live="polite">
        {value}
        {suffix && <i> {suffix}</i>}
      </span>
      <button
        type="button"
        className="more press"
        aria-label={more.label}
        disabled={more.disabled}
        onClick={more.act}
      >
        +
      </button>
    </div>
  )
}
const summary = (lines: Line[]) => {
  if (lines.length > 1) return plural(units(lines)) + " en tu carro"
  const [{ id, quantity }] = lines
  return byId(id)!.name + (quantity > 1 ? ", " + quantity + " unidades" : "")
}
/** Carro flotante y aviso de lo último agregado. `added` se conserva para que el aviso salga con su texto. */
export function Dock({
  bag,
  added,
  notice,
  hidden,
  undo,
  openBag,
  cart,
}: {
  bag: Line[]
  added: Line[]
  notice: boolean
  hidden: boolean
  undo: () => void
  openBag: () => void
  cart: Ref<HTMLButtonElement>
}) {
  const count = units(bag)
  const last = added.at(-1)
  return (
    <div className="dock">
      <p className="sr-only" role="status">
        {notice && last ? "Agregado al carro: " + summary(added) : ""}
      </p>
      <div className={notice ? "toast on" : "toast"}>
        {last && (
          <>
            <img src={imageOf(byId(last.id)!)} alt="" />
            <div>
              <b>Agregado al carro</b>
              <span>{summary(added)}</span>
            </div>
            <button type="button" className="lnk" onClick={undo}>
              Deshacer
            </button>
          </>
        )}
      </div>
      <button
        type="button"
        ref={cart}
        className={"float" + (count ? " has" : "") + (hidden ? " away" : "")}
        aria-label={"Abrir carro, " + plural(count)}
        onClick={openBag}
      >
        <span className="ci">
          <CartIcon />
          <i className="bdg">{count}</i>
        </span>
        {count > 0 && (
          <span className="fx">
            <span className="un">
              {bag.slice(-3).map((l) => (
                <img key={l.id + l.size} src={imageOf(byId(l.id)!)} alt="" />
              ))}
            </span>
            <span className="ft">
              <b>{money(subtotal(bag))}</b>
              <span>{plural(count)}</span>
            </span>
            <span className="see">Ver carro</span>
          </span>
        )}
      </button>
    </div>
  )
}
const easing = "cubic-bezier(0.77, 0, 0.175, 1)"
/** La foto viaja al carro: muestra dónde quedó el producto. */
export function fly(from: Element, cart: HTMLElement | null) {
  const img = from.closest(".card, .det, .hogar, .esc")?.querySelector("img")
  if (!img?.animate || !cart || matchMedia("(prefers-reduced-motion: reduce)").matches) return
  const a = img.getBoundingClientRect()
  const z = cart.getBoundingClientRect()
  const size = Math.min(a.width, 200)
  const x = a.left + (a.width - size) / 2
  const y = a.top + (a.height - size) / 2
  const ghost = document.createElement("img")
  ghost.src = img.currentSrc || img.src
  ghost.alt = ""
  ghost.className = "ghost-photo"
  Object.assign(ghost.style, { left: x + "px", top: y + "px", width: size + "px", height: size + "px" })
  document.body.append(ghost)
  const dx = z.left + 36 - x - size / 2
  const dy = z.top + z.height / 2 - y - size / 2
  const trip = ghost.animate(
    [
      { transform: "none", opacity: 1 },
      { opacity: 1, offset: 0.75 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.18)`, opacity: 0 },
    ],
    { duration: 480, easing },
  )
  trip.oncancel = () => ghost.remove()
  trip.onfinish = () => {
    ghost.remove()
    cart.animate([{ transform: "scale(1)" }, { transform: "scale(1.05)" }, { transform: "scale(1)" }], {
      duration: 220,
      easing,
    })
  }
}
