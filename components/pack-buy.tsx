import { useRef, useState, type CSSProperties } from "react"
import { byId, canAdd, imageOf, limitOf, money, priceOf } from "@/lib/store"
import {
  FOOT,
  PACK_ID,
  PACK_IMAGE,
  PACK_PRICE,
  PAIRS,
  PAIR_IMAGE,
  SINGLE_PRICE,
  centimeters,
  fits,
  packSize,
  packSizes,
  recommend,
  singleSize,
  singleSizes,
} from "@/lib/pack"
import { CartIcon } from "./cart"
import type { useShop } from "./shop"
import { DeliveryFact, ShippingFact, useTerms } from "./terms"
import { POLICIES, RETURN_DAYS, shippingFor } from "@/lib/terms"
import type { useCatalog } from "./use-catalog"

const amountOf = (size: string, initial: number) =>
  byId(PACK_ID)?.variants.find((v) => v.name === size)?.price ?? initial
const stockOf = (size: string) => limitOf({ id: PACK_ID, size, quantity: 1 })
type Sizes = (string | null)[]

function PairSizes({
  pair,
  label,
  size,
  missing,
  gone,
  pick,
}: {
  pair: number
  label: string
  size: string | null
  missing: boolean
  /** Tallas agotadas. */
  gone: string[]
  pick: (size: string) => void
}) {
  const id = "par-" + (pair + 1)
  const fit = fits.find((f) => f.name === size)
  return (
    <div className={missing ? "pair-size missing" : "pair-size"}>
      <div className="pair-top">
        <b id={id}>{label}</b>
        <span id={id + "-ayuda"} role="status">
          {fit
            ? "Pie de hasta " + centimeters(fit.cm)
            : missing
              ? "Falta elegir esta talla"
              : "Elige una talla"}
        </span>
      </div>
      <div className="sizes" role="group" aria-labelledby={id} aria-describedby={id + "-ayuda"}>
        {fits.map(({ name }) => (
          <button
            type="button"
            className="size press"
            key={name}
            aria-pressed={name === size}
            disabled={gone.includes(name)}
            onClick={() => pick(name)}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  )
}
/** Elección de pares y tallas. La comparten la portada y la página del producto. */
export function usePack(
  shop: ReturnType<typeof useShop>,
  { state, load }: ReturnType<typeof useCatalog>,
) {
  const loaded = state === "ready"
  const pack = byId(PACK_ID)
  const packAmount = amountOf(packSizes[0], PACK_PRICE)
  const singleAmount = amountOf(singleSizes[0], SINGLE_PRICE)
  const price = money(packAmount)
  const single = money(singleAmount)
  const saving = PAIRS * singleAmount - packAmount
  const options = [
    {
      count: PAIRS,
      name: "Pack de 3 pares",
      price,
      note: saving > 0 ? "Ahorras " + money(saving) : "Tres tallas a elección",
    },
    { count: 1, name: "1 par", price: single, note: "Una talla" },
  ]
  const [all, setSizes] = useState<Sizes>(Array(PAIRS).fill(null))
  const [count, setCount] = useState(PAIRS)
  // Las tallas ocultas se conservan por si vuelve al pack.
  const sizes = all.slice(0, count)
  const sizeOf = (ready: string[]) => (count === 1 ? singleSize(ready[0]) : packSize(ready))
  const picked = sizes.filter((size) => size !== null)
  const line = { id: PACK_ID, size: picked.length === count ? sizeOf(picked) : "", quantity: 1 }
  const total = pack?.sizes.includes(line.size) ? priceOf(line) : count === 1 ? singleAmount : packAmount
  const gone =
    loaded && count === 1 ? fits.map((f) => f.name).filter((name) => !stockOf(singleSize(name))) : []
  const [asked, ask] = useState(false)
  const [problem, setProblem] = useState("")
  const picker = useRef<HTMLDivElement>(null)
  const pick = (pair: number, size: string) => {
    setSizes((old) => old.map((was, i) => (i === pair ? size : was)))
    setProblem("")
  }
  /** Línea lista para el carro, o nada si falta una talla o el carro llegó a su límite. */
  const chosen = () => {
    ask(picked.length < count)
    if (picked.length < count) {
      const first = sizes.indexOf(null)
      picker.current?.querySelectorAll<HTMLElement>(".sizes")[first].querySelector("button")?.focus()
      return
    }
    const fitsInBag = canAdd(shop.bag, line)
    setProblem(
      fitsInBag
        ? ""
        : limitOf(line) === 0
          ? "Esas tallas están agotadas. Elige otras."
          : "Alcanzaste el límite para este carro.",
    )
    return fitsInBag ? line : undefined
  }
  return {
    asked,
    chosen,
    count,
    gone,
    load,
    loaded,
    options,
    pack,
    pick,
    picker,
    price,
    problem,
    single,
    sizes,
    state,
    total,
    choose(next: number) {
      setCount(next)
      ask(false)
      setProblem("")
    },
  }
}
type Pack = ReturnType<typeof usePack>
/** `photo` muestra la zapatilla al lado; sin ella, la tabla ocupa ese lugar. */
export function SizeGuide({ pack: { sizes, pick }, photo = true }: { pack: Pack; photo?: boolean }) {
  const [foot, setFoot] = useState(FOOT.start)
  const best = recommend(foot)
  const table = (
    <table>
      <thead>
        <tr>
          <th scope="col">Talla</th>
          <th scope="col">Largo del pie</th>
        </tr>
      </thead>
      <tbody>
        {fits.map(({ name, cm }) => (
          <tr key={name} className={name === best ? "mine" : undefined}>
            <th scope="row">{name}</th>
            <td>{centimeters(cm)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
  return (
    <section id="tallas" className="w sec">
      <h2>Mide tu pie y elige.</h2>
      <p className="sub">
        Mide del talón al dedo más largo. Si quedas entre dos tallas, elige la mayor.
      </p>
      <div className="guide">
        {photo && (
          <img
            className="photo top-view"
            src="/images/zapatillas-agua-arriba.webp"
            width="799"
            height="533"
            loading="lazy"
            alt="Zapatilla de agua negra vista desde arriba"
          />
        )}
        <div className="guide-tools">
          <div>
            <label htmlFor="largo">
              <span>Largo de tu pie</span>
              <span>{centimeters(foot)}</span>
            </label>
            <input
              id="largo"
              type="range"
              min={FOOT.min}
              max={FOOT.max}
              step="0.1"
              value={foot}
              aria-label="Largo de tu pie"
              style={{ "--p": (foot - FOOT.min) / (FOOT.max - FOOT.min) } as CSSProperties}
              aria-valuetext={centimeters(foot)}
              onChange={(e) => setFoot(Number(e.target.value))}
            />
          </div>
          <p className="best" aria-live="polite">
            Tu talla es {best}
          </p>
          <div className="apply" role="group" aria-labelledby="usar-talla">
            <span id="usar-talla">Usar esta talla en:</span>
            <div>
              {sizes.map((size, i) => (
                <button
                  type="button"
                  className="size press"
                  key={i}
                  aria-pressed={size === best}
                  onClick={() => pick(i, best)}
                >
                  {sizes.length > 1 ? "Par " + (i + 1) : "Mi par"}
                </button>
              ))}
            </div>
          </div>
          {photo && table}
        </div>
        {!photo && table}
      </div>
    </section>
  )
}
/** Lo que paga el cliente, con el envío sumado. */
function Bill({ total, region }: { total: number; region: string }) {
  const terms = useTerms()
  const shipping = terms ? shippingFor(total, region, terms) : null
  if (shipping === null) return null
  return (
    <dl className="bill">
      <div>
        <dt>Zapatillas</dt>
        <dd>{money(total)}</dd>
      </div>
      <div>
        <dt>Envío a {region || "todo Chile"}</dt>
        <dd>{shipping ? money(shipping) : "Gratis"}</dd>
      </div>
      <div>
        <dt>Total</dt>
        <dd>{money(total + shipping)}</dd>
      </div>
    </dl>
  )
}
/** `bill` cambia los datos de envío y devolución por la suma con el total. */
export function BuyBox({
  pack: buy,
  shop,
  bill,
}: {
  pack: Pack
  shop: ReturnType<typeof useShop>
  bill?: boolean
}) {
  const { asked, choose, chosen, count, gone, load, loaded, options, pack, pick, picker } = buy
  const { problem, sizes, state, total } = buy
  return (
    <section id="comprar" className="w sec det">
      <img
        className={count === 1 ? "photo pack-photo whole" : "photo pack-photo"}
        src={count === 1 ? PAIR_IMAGE : pack ? imageOf(pack) : PACK_IMAGE}
        width="1000"
        height="1389"
        loading="lazy"
        alt={
          count === 1
            ? "Un par de zapatillas de agua negras, de lado"
            : "Tres pares de zapatillas de agua negras, con la suela a la vista"
        }
      />
      <div className="buy-box">
        <div className="buy-top">
          <h2>{pack?.name ?? "Zapatillas de Agua Unisex"}</h2>
          <p>
            <strong className="big">{money(total)}</strong> IVA incluido
          </p>
        </div>
        <div className="options" role="group" aria-label="Cantidad de pares">
          {options.map((o) => (
            <button
              type="button"
              className="size option press"
              key={o.count}
              aria-pressed={o.count === count}
              onClick={() => choose(o.count)}
            >
              <b>{o.name}</b>
              <span>{o.price}</span>
              <span>{o.note}</span>
            </button>
          ))}
        </div>
        <div className="pair-list" ref={picker}>
          {sizes.map((size, i) => (
            <PairSizes
              key={i}
              pair={i}
              label={count === 1 ? "Tu talla" : "Talla par " + (i + 1)}
              size={size}
              missing={asked && !size}
              gone={gone}
              pick={(next) => pick(i, next)}
            />
          ))}
        </div>
        <a className="measure" href="#tallas">
          ¿No sabes tu talla? Mide tu pie
        </a>
        {problem && (
          <p role="alert" className="err">
            {problem}
          </p>
        )}
        {loaded && !pack && <p role="status">Este producto no está disponible por ahora.</p>}
        {state === "error" && (
          <p role="alert" className="err">
            No pudimos conectar con la tienda.{" "}
            <button type="button" className="lnk" onClick={load}>
              Reintentar
            </button>
          </p>
        )}
        {bill && <Bill total={total} region={shop.customer.region} />}
        <div className="buy-actions">
          <button
            type="button"
            className="go press"
            disabled={!pack}
            onClick={() => {
              const line = chosen()
              if (!line) return
              shop.put([line])
              shop.openBag()
            }}
          >
            Comprar ahora
          </button>
          <button
            type="button"
            className="line2 press"
            disabled={!pack}
            onClick={(e) => {
              const line = chosen()
              if (line) shop.add([line], e.currentTarget)
            }}
          >
            <CartIcon />
            Agregar al carro
          </button>
        </div>
        {!bill && (
          <div className="facts">
            <ShippingFact region={shop.customer.region} />
            <DeliveryFact />
            <p>
              <b>{RETURN_DAYS} días para devolverlas</b>
              Desde que las recibes y sin daños. <a href={POLICIES}>Ver políticas</a>
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
