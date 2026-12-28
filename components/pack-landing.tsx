"use client"
import { useRef, useState } from "react"
import { FREE_FROM, SHIPPING, byId, canAdd, imageOf, money } from "@/lib/store"
import { FOOT, PACK_ID, PAIRS, centimeters, fits, packSize, recommend } from "@/lib/pack"
import { Logo } from "./brand"
import { CartIcon } from "./cart"
import { Purchase, useShop } from "./shop"

const pack = byId(PACK_ID)!
const price = money(pack.price)
const pairs = Array.from({ length: PAIRS }, (_, i) => i)
type Sizes = (string | null)[]

function PairSizes({
  pair,
  size,
  missing,
  pick,
}: {
  pair: number
  size: string | null
  missing: boolean
  pick: (size: string) => void
}) {
  const id = "par-" + (pair + 1)
  const fit = fits.find((f) => f.name === size)
  return (
    <div className={missing ? "pair-size missing" : "pair-size"}>
      <div className="pair-top">
        <b id={id}>Talla par {pair + 1}</b>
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
              {pairs.map((i) => (
                <button
                  type="button"
                  className="size press"
                  key={i}
                  aria-pressed={sizes[i] === best}
                  onClick={() => pick(i, best)}
                >
                  Par {i + 1}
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
  return (
    <section id="preguntas" className="w sec faq">
      <h2>Preguntas frecuentes</h2>
      <div>
        <details open>
          <summary>¿Puedo elegir tallas distintas?</summary>
          <p>Sí, eliges la talla de cada par.</p>
        </details>
        <details open>
          <summary>¿Cuánto demora?</summary>
          <p>Entre 10 y 20 días hábiles. Es un producto importado y te enviamos el seguimiento.</p>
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
            Tienes 10 días desde que las recibes para devolverlas sin uso. Escríbenos y te explicamos
            cómo.
          </p>
        </details>
      </div>
    </section>
  )
}
export function PackLanding() {
  const shop = useShop()
  const [sizes, setSizes] = useState<Sizes>(pairs.map(() => null))
  const [asked, ask] = useState(false)
  const [full, setFull] = useState(false)
  const picker = useRef<HTMLDivElement>(null)
  const pick = (pair: number, size: string) => {
    setSizes((all) => all.map((old, i) => (i === pair ? size : old)))
    setFull(false)
  }
  /** Línea lista para el carro, o nada si falta una talla o el carro llegó a su límite. */
  const chosen = () => {
    const ready = sizes.filter((size) => size !== null)
    ask(ready.length < PAIRS)
    if (ready.length < PAIRS) {
      const first = sizes.indexOf(null)
      picker.current?.querySelectorAll<HTMLElement>(".sizes")[first].querySelector("button")?.focus()
      return
    }
    const line = { id: PACK_ID, size: packSize(ready), quantity: 1 }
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
          <p className="sub">3 pares livianos para playa, río y piscina. Tú eliges las tallas.</p>
          <div className="intro-buy">
            <a className="go press" href="#comprar">
              Elegir mis tallas
            </a>
            <p>
              <strong>{price}</strong> los 3 pares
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
            className="photo pack-photo"
            src={imageOf(pack)}
            width="1000"
            height="1389"
            loading="lazy"
            alt="Tres pares de zapatillas de agua negras, con la suela a la vista"
          />
          <div className="buy-box">
            <div className="buy-top">
              <p className="path">Verano, Playa y piscina</p>
              <h2>{pack.name}</h2>
              <p>
                <strong className="big">{price}</strong> IVA incluido
              </p>
            </div>
            <div className="pair-list" ref={picker}>
              {sizes.map((size, i) => (
                <PairSizes
                  key={i}
                  pair={i}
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
              <p>
                <b>Envío a todo Chile: {money(SHIPPING)}</b>
                Gratis en compras desde {money(FREE_FROM)}.
              </p>
              <p>
                <b>Llega entre 10 y 20 días hábiles</b>
                Es un producto importado y te enviamos el seguimiento.
              </p>
              <p>
                <b>10 días para devolverlas</b>
                Desde que las recibes y sin uso.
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
              <p className="sub">Tallas 36 a 45, a elección.</p>
            </div>
            <a className="go press" href="#comprar">
              Elegir mis tallas
            </a>
          </div>
        </section>
      </main>
      <footer className="w foot">
        <span>Premium Store Max © 2026, Santiago, Chile</span>
        <a href="/">Ir a la tienda</a>
        <a href="/#envio">Envío</a>
      </footer>
      <Purchase shop={shop} catalog="/#productos" />
    </div>
  )
}
