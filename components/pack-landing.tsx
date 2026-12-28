"use client"
import { useEffect, useRef, useState } from "react"
import { byId, canAdd, imageOf, money } from "@/lib/store"
import {
  FOOT,
  PACK_ID,
  PACK_PRICE,
  PAIRS,
  SINGLE_PRICE,
  centimeters,
  fits,
  packSize,
  recommend,
  singleSize,
} from "@/lib/pack"
import { Logo } from "./brand"
import { CartIcon } from "./cart"
import { Purchase, useShop } from "./shop"
import { AdsConsent } from "./ads"
import { trackProduct } from "@/lib/pixel"
import { DeliveryFact, Footer, ShippingFact, useTerms } from "./terms"
import { POLICIES, RETURN_DAYS, deliveryTime } from "@/lib/terms"

const pack = byId(PACK_ID)!
const price = money(PACK_PRICE)
const single = money(SINGLE_PRICE)
const options = [
  {
    count: PAIRS,
    name: "Pack de 3 pares",
    price,
    note: "Ahorras " + money(PAIRS * SINGLE_PRICE - PACK_PRICE),
  },
  { count: 1, name: "1 par", price: single, note: "Una talla" },
]
type Sizes = (string | null)[]

function PairSizes({
  pair,
  label,
  size,
  missing,
  pick,
}: {
  pair: number
  label: string
  size: string | null
  missing: boolean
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
            onClick={() => pick(name)}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  )
}
function SizeGuide({ sizes, pick }: { sizes: Sizes; pick: (pair: number, size: string) => void }) {
  const [foot, setFoot] = useState(FOOT.start)
  const best = recommend(foot)
  return (
    <section id="tallas" className="w sec">
      <h2>Mide tu pie y elige.</h2>
      <p className="sub">
        Mide del talón al dedo más largo. Si quedas entre dos tallas, elige la mayor.
      </p>
      <div className="guide">
        <img
          className="photo top-view"
          src="/images/zapatillas-agua-arriba.webp"
          width="799"
          height="533"
          loading="lazy"
          alt="Zapatilla de agua negra vista desde arriba"
        />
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
          <table>
            <thead>
              <tr>
                <th scope="col">Talla</th>
                <th scope="col">Largo del pie</th>
              </tr>
            </thead>
            <tbody>
              {fits.map(({ name, cm }) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>{centimeters(cm)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
function Benefits() {
  return (
    <section className="w sec">
      <h2 className="benefits-title">Piedras, arena caliente, bordes de piscina.</h2>
      <div className="benefits">
        <div>
          <img
            className="photo"
            src="/images/zapatillas-agua-par.webp"
            width="799"
            height="799"
            loading="lazy"
            alt="Par de zapatillas de agua negras, de lado"
          />
          <h3>Livianas y delgadas, para caminar y nadar</h3>
          <p>Se ponen sin cordones. Para hombre y mujer.</p>
        </div>
        <div>
          <img
            className="photo"
            src="/images/zapatillas-agua-suela.webp"
            width="799"
            height="533"
            loading="lazy"
            alt="Suela negra con relieve hexagonal"
          />
          <h3>Suela antideslizante</h3>
        </div>
        <div>
          <img
            className="photo"
            src="/images/zapatillas-agua-doblada.webp"
            width="1060"
            height="705"
            loading="lazy"
            alt="Zapatilla de agua doblada por la mitad"
          />
          <h3>Tela de secado rápido</h3>
          <p>Flexibles, se doblan por la mitad.</p>
        </div>
      </div>
    </section>
  )
}
function Questions() {
  const shipping = useTerms()?.shipping
  return (
    <section id="preguntas" className="w sec faq">
      <h2>Preguntas frecuentes</h2>
      <div>
        <details open>
          <summary>¿Puedo elegir tallas distintas?</summary>
          <p>Sí, en el pack eliges la talla de cada par.</p>
        </details>
        <details open>
          <summary>¿Puedo comprar solo 1 par?</summary>
          <p>
            Sí, 1 par cuesta {single}. En el pack de 3 cada par sale más barato: {price} en total.
          </p>
        </details>
        <details open>
          <summary>¿Cuánto demora?</summary>
          <p>
            {shipping
              ? `Llega en un plazo de ${deliveryTime(shipping)}. Es un producto importado.`
              : "Publicaremos el plazo antes de abrir las ventas. Es un producto importado."}
          </p>
        </details>
        <details>
          <summary>¿Qué incluye el pack?</summary>
          <p>3 pares de zapatillas de agua color negro.</p>
        </details>
        <details>
          <summary>¿Cómo las cuido?</summary>
          <p>Enjuágalas con agua dulce después de usarlas y sécalas a la sombra.</p>
        </details>
        <details>
          <summary>¿Y si no me quedan bien?</summary>
          <p>
            Tienes {RETURN_DAYS} días desde que las recibes para devolverlas sin daños. Puedes
            probártelas. <a href={POLICIES + "#devoluciones"}>Ver cómo se hace</a>
          </p>
        </details>
      </div>
    </section>
  )
}
export function PackLanding() {
  const shop = useShop()
  const [all, setSizes] = useState<Sizes>(Array(PAIRS).fill(null))
  const [count, setCount] = useState(PAIRS)
  // Las tallas ocultas se conservan por si vuelve al pack.
  const sizes = all.slice(0, count)
  const [asked, ask] = useState(false)
  const [full, setFull] = useState(false)
  const picker = useRef<HTMLDivElement>(null)
  useEffect(() => trackProduct(PACK_ID), [])
  const pick = (pair: number, size: string) => {
    setSizes((old) => old.map((was, i) => (i === pair ? size : was)))
    setFull(false)
  }
  /** Línea lista para el carro, o nada si falta una talla o el carro llegó a su límite. */
  const chosen = () => {
    const ready = sizes.filter((size) => size !== null)
    ask(ready.length < count)
    if (ready.length < count) {
      const first = sizes.indexOf(null)
      picker.current?.querySelectorAll<HTMLElement>(".sizes")[first].querySelector("button")?.focus()
      return
    }
    const line = { id: PACK_ID, size: count === 1 ? singleSize(ready[0]) : packSize(ready), quantity: 1 }
    const fitsInBag = canAdd(shop.bag, line)
    setFull(!fitsInBag)
    return fitsInBag ? line : undefined
  }
  return (
    <div className="pg landing">
      <a className="skip" href="#comprar">
        Saltar a la compra
      </a>
      <header className="w head">
        <Logo />
        <nav aria-label="Principal">
          <a href="#comprar">Comprar</a>
          <a href="#tallas">Tallas</a>
          <a href="#preguntas">Preguntas</a>
        </nav>
        <a className="to-shop" href="/#productos">
          Ver tienda
        </a>
      </header>
      <main>
        <section className="w intro">
          <h1>Del agua a&nbsp;la&nbsp;arena, sin sacártelas.</h1>
          <p className="sub">Livianas, para playa, río y piscina. Lleva 1 par o el pack de 3.</p>
          <div className="intro-buy">
            <a className="go press" href="#comprar">
              Elegir mis tallas
            </a>
            <p>
              <strong>{price}</strong> los 3 pares, o {single} el par
            </p>
          </div>
          <div className="intro-photos">
            <img
              className="photo"
              src="/images/zapatillas-agua-de-pie.webp"
              width="799"
              height="737"
              fetchPriority="high"
              alt="Par de zapatillas de agua negras apoyadas de pie, una muestra la abertura"
            />
            <img
              className="photo"
              src="/images/zapatillas-agua-lado-y-suela.webp"
              width="799"
              height="737"
              loading="lazy"
              alt="Zapatillas de agua negras, una de lado y otra mostrando la suela"
            />
          </div>
        </section>
        <section id="comprar" className="w sec det">
          <img
            className={count === 1 ? "photo pack-photo whole" : "photo pack-photo"}
            src={count === 1 ? "/images/zapatillas-agua-par.webp" : imageOf(pack)}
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
              <p className="path">Verano, Playa y piscina</p>
              <h2>{pack.name}</h2>
              <p>
                <strong className="big">{count === 1 ? single : price}</strong> IVA incluido
              </p>
            </div>
            <div className="options" role="group" aria-label="Cantidad de pares">
              {options.map((o) => (
                <button
                  type="button"
                  className="size option press"
                  key={o.count}
                  aria-pressed={o.count === count}
                  onClick={() => {
                    setCount(o.count)
                    ask(false)
                    setFull(false)
                  }}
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
                  pick={(next) => pick(i, next)}
                />
              ))}
            </div>
            <a className="measure" href="#tallas">
              ¿No sabes tu talla? Mide tu pie
            </a>
            {full && (
              <p role="alert" className="err">
                Alcanzaste el límite para este carro.
              </p>
            )}
            <div className="buy-actions">
              <button
                type="button"
                className="go press"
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
                onClick={(e) => {
                  const line = chosen()
                  if (line) shop.add([line], e.currentTarget)
                }}
              >
                <CartIcon />
                Agregar al carro
              </button>
            </div>
            <div className="facts">
              <ShippingFact region={shop.customer.region} />
              <DeliveryFact />
              <p>
                <b>{RETURN_DAYS} días para devolverlas</b>
                Desde que las recibes y sin daños. <a href={POLICIES}>Ver políticas</a>
              </p>
            </div>
          </div>
        </section>
        <SizeGuide sizes={sizes} pick={pick} />
        <Benefits />
        <Questions />
        <section className="closing">
          <div className="w">
            <div>
              <h2>3 pares por {price}.</h2>
              <p className="sub">O 1 par por {single}. Tallas 36 a 45, a elección.</p>
            </div>
            <a className="go press" href="#comprar">
              Elegir mis tallas
            </a>
          </div>
        </section>
      </main>
      <Footer>
        <a href="/">Ir a la tienda</a>
      </Footer>
      <Purchase shop={shop} catalog="/#productos" />
      <AdsConsent />
    </div>
  )
}
