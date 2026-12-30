"use client"
import { useEffect, useRef, useState } from "react"
import { arrival, stops, type CalendarDay } from "@/lib/chile"
import { PACK_PAGE, PACK_PRICE } from "@/lib/pack"
import { money, products } from "@/lib/store"
import {
  POLICIES,
  RETURN_DAYS,
  WARRANTY_MONTHS,
  deliveryTime,
  shippingFor,
  type ShippingTerms,
} from "@/lib/terms"
import { AdsConsent } from "./ads"
import { Logo } from "./brand"
import { usePack } from "./pack-buy"
import { useShop } from "./shop"
import { Footer, useTerms } from "./terms"
import type { ChileScene, ChileStage } from "./three/chile"
import { useScene } from "./three/use-scene"
import { useCatalog } from "./use-catalog"
import "./chile.css"

const scenes = Object.fromEntries(
  (["pais", "region", "caja"] as const).map((name) => [
    name,
    (canvas: HTMLCanvasElement) => import("./three/chile").then(({ open }) => open(canvas, name)),
  ]),
) as Record<ChileScene, (canvas: HTMLCanvasElement) => Promise<ChileStage>>

function Scene({ name, label, at = "" }: { name: ChileScene; label: string; at?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useScene(canvas, scenes[name])
  useEffect(() => stage?.go(at), [stage, at])
  return (
    <div className={"scene scene-" + name} role="img" aria-label={label}>
      <canvas ref={canvas} />
    </div>
  )
}
/** Sin las condiciones guardadas en la administración no se promete ningún precio ni plazo. */
const LATER = "Publicaremos el costo y el plazo antes de abrir las ventas."

function Regions({ shipping, loading }: { shipping?: ShippingTerms | null; loading: boolean }) {
  const [stop, go] = useState(stops.find((s) => s.id === "metropolitana")!)
  const same = !shipping || Object.values(shipping.regions).every((price) => price === shipping.price)
  return (
    <section id="regiones" className="regions" tabIndex={-1}>
      <Scene name="region" at={stop.id} label="Mapa de Chile en relieve, con un paquete en una región" />
      <div className="w">
        <h2>
          El paisaje cambia. <br />
          {same ? "El envío cuesta lo\u00a0mismo." : "Igual llegamos."}
        </h2>
        <div className="region-cost" aria-live="polite">
          <p>Envío a {stop.city} y al resto de la región</p>
          {shipping ? (
            <>
              <b>{money(shippingFor(-1, stop.region, { shipping })!)}</b>
              <p>Llega en {deliveryTime(shipping)} desde que confirmamos tu pago.</p>
            </>
          ) : (
            !loading && <p>{LATER}</p>
          )}
        </div>
        <div className="region-list" role="group" aria-label="Elige tu región">
          {stops.map((s) => (
            <button
              type="button"
              className="press"
              key={s.id}
              aria-pressed={s === stop}
              onClick={(e) => {
                go(s)
                // En el teléfono la lista se desliza: la elegida queda completa a la vista.
                e.currentTarget.scrollIntoView?.({
                  block: "nearest",
                  inline: "center",
                  behavior: "smooth",
                })
              }}
            >
              {s.region.replace(" de Santiago", "")}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
const STEP = 1000
function Calculator({ shipping, freeFrom }: { shipping: ShippingTerms; freeFrom: number }) {
  const [amount, setAmount] = useState(Math.round(PACK_PRICE / STEP) * STEP)
  const cost = shippingFor(amount, "", { shipping })!
  const max = Math.ceil((freeFrom * 1.5) / 10_000) * 10_000
  return (
    <section className="w sec pair-up">
      <div>
        <h2>Desde {money(freeFrom)}, el envío es gratis.</h2>
        <p>Mueve el monto de tu compra y mira cuánto pagas en total.</p>
      </div>
      <div className="calc">
        <label>
          <span>
            Tu compra <b>{money(amount)}</b>
          </span>
          <input
            type="range"
            min={10 * STEP}
            max={max}
            step={STEP}
            value={Math.min(amount, max)}
            aria-valuetext={money(amount)}
            onChange={(e) => setAmount(Number(e.target.value))}
          />
        </label>
        <p>
          Envío <span>{cost ? money(cost) : "Gratis"}</span>
        </p>
        <p className="calc-total">
          Total <b>{money(amount + cost)}</b>
        </p>
        <p className="note" role="status">
          {cost ? `Te faltan ${money(freeFrom - amount)} para el envío gratis.` : "Tu envío es gratis."}
        </p>
      </div>
    </section>
  )
}
const monthOf = (d: Date) => d.toLocaleDateString("es-CL", { month: "long" })
const marks: Partial<Record<CalendarDay["kind"], string>> = { today: "Hoy", holiday: "Feriado" }
function Arrival({ shipping }: { shipping: ShippingTerms }) {
  const { first, last, days } = arrival(new Date(), shipping.minDays, shipping.maxDays)
  const end = `${last.getDate()} de ${monthOf(last)}`
  const from = `${first.getDate()}${first.getMonth() === last.getMonth() ? "" : ` de ${monthOf(first)}`}`
  const range = +first === +last ? `el ${end}` : `entre el ${from} y el ${end}`
  const noteOf = ({ date, kind }: CalendarDay, i: number) =>
    marks[kind] ??
    (+date === +first
      ? "Desde"
      : +date === +last
        ? "Hasta"
        : i === 0 || date.getDate() <= 1
          ? monthOf(date).slice(0, 3)
          : "")
  return (
    <section className="w sec pair-up">
      <div>
        <h2>Si pagas hoy, llega {range}.</h2>
        <p>
          Son productos importados, por eso demoran {deliveryTime(shipping)}. No contamos fines de
          semana, y otros feriados pueden sumar días.
        </p>
      </div>
      <div className="days" role="img" aria-label={`Calendario: llega ${range}`}>
        {["Lunes", "Martes", "Miérc.", "Jueves", "Viernes"].map((name) => (
          <span key={name}>{name}</span>
        ))}
        {days.map((day, i) => (
          <div key={+day.date} className={day.kind}>
            <b>{day.date.getDate()}</b>
            <small>{noteOf(day, i)}</small>
          </div>
        ))}
      </div>
    </section>
  )
}
const steps = [
  {
    title: "Eliges los productos",
    text: "Los agregas al carro y escribes tu dirección. No necesitas una cuenta.",
  },
  {
    title: "Nos envías el pedido",
    text: "El mensaje de WhatsApp se escribe solo. Por ahí te mandamos los datos para transferir.",
  },
  { title: "Lo despachamos", text: "Confirmamos tu pago y pedimos el envío a tu dirección." },
]
function Steps() {
  const [step, setStep] = useState(0)
  return (
    <section id="comprar" className="w sec buy-steps">
      <h2>Pides por WhatsApp y pagas por transferencia.</h2>
      <div>
        <ol>
          {steps.map(({ title, text }, i) => (
            <li key={title}>
              <button type="button" aria-pressed={i === step} onClick={() => setStep(i)}>
                <b>{title}</b>
                <span>{text}</span>
              </button>
            </li>
          ))}
        </ol>
        <Scene name="caja" at={String(step + 1)} label="Caja de cartón de premiummax" />
      </div>
    </section>
  )
}
function OnSale() {
  const catalog = useCatalog()
  const pack = usePack(useShop(false), catalog)
  const loaded = catalog.state === "ready"
  // Mientras cargan se supone lo de hoy: las zapatillas son el único producto.
  const shoes = !loaded || !!pack.pack
  const more = loaded && products.length > (pack.pack ? 1 : 0)
  return (
    <section id="productos" className="w sec on-sale">
      <h2>En la tienda ahora.</h2>
      {shoes && (
        <div>
          <img
            className="photo"
            src="/images/zapatillas-agua-lado-y-suela.webp"
            width="799"
            height="737"
            loading="lazy"
            alt="Zapatillas de agua negras, una de lado y otra mostrando la suela"
          />
          <div>
            <h3>Zapatillas de agua unisex</h3>
            <p>Tela de secado rápido y suela antideslizante, de la talla 36 a la 45.</p>
            <p>
              <b>
                1 par por {pack.single}
                <br />3 pares por {pack.price}
              </b>
            </p>
            <a className="go press" href={PACK_PAGE}>
              Elegir mis tallas
            </a>
          </div>
        </div>
      )}
      {more && (
        <a className="line2 press" href="/#productos">
          Ver todos los productos
        </a>
      )}
    </section>
  )
}
/** Landing de la marca: una tienda que llega a cualquier región. Los productos se compran en sus páginas. */
export function ChileLanding() {
  const terms = useTerms()
  const shipping = terms?.shipping
  const returns = terms?.returns
  return (
    <div className="pg chile">
      <a className="skip" href="#regiones">
        Saltar a las regiones
      </a>
      <div className="chile-top" id="inicio">
        <Scene
          name="pais"
          label="Mapa de Chile en relieve, del desierto a los hielos del sur, con un paquete que lo recorre"
        />
        <header className="w head">
          <Logo href="#inicio" />
          <nav aria-label="Principal">
            <a href="#regiones">Envío</a>
            <a href="#comprar">Cómo comprar</a>
            <a href="#preguntas">Preguntas</a>
          </nav>
          <a className="to-shop" href="/">
            Ver tienda
          </a>
        </header>
        <div className="w">
          <section className="chile-text">
            <h1>Llegamos a todo Chile.</h1>
            <p>Compra en línea y recibe en cualquier región, de Arica a Punta Arenas.</p>
            <a className="go press" href="#regiones">
              Buscar mi región
            </a>
          </section>
        </div>
      </div>
      <main>
        <Regions shipping={shipping} loading={!terms} />
        {shipping?.freeFrom && <Calculator shipping={shipping} freeFrom={shipping.freeFrom} />}
        {/* Con plazos más largos el calendario no cabe en una pantalla. */}
        {shipping && shipping.maxDays <= 30 && <Arrival shipping={shipping} />}
        <Steps />
        <OnSale />
        <section className="w sec promises">
          <div>
            <h2>
              <b>{RETURN_DAYS} días</b> para arrepentirte
            </h2>
            <p>
              Cuentan desde que recibes el producto y no tienes que dar un motivo.{" "}
              {returns &&
                (returns.paidBy === "store"
                  ? "Nosotros pagamos el envío de vuelta. "
                  : "El envío de vuelta lo pagas tú, salvo que tenga una falla o no sea lo que pediste. ")}
              <a href={POLICIES + "#devoluciones"}>Ver cómo se hace</a>
            </p>
          </div>
          <div>
            <h2>
              <b>{WARRANTY_MONTHS} meses</b> de garantía legal
            </h2>
            <p>
              Si llega con una falla o deja de funcionar, eliges entre cambio, reparación gratis o
              devolución de tu dinero.
            </p>
          </div>
        </section>
        <section id="preguntas" className="w sec faq">
          <h2>Preguntas frecuentes</h2>
          <div>
            <details open>
              <summary>¿Envían a mi comuna?</summary>
              <p>
                Enviamos a las 16 regiones. Eliges tu comuna y escribes tu dirección al hacer el pedido.
              </p>
            </details>
            <details>
              <summary>¿Cuánto demora?</summary>
              <p>
                {shipping
                  ? `Llega en ${deliveryTime(shipping)}, porque son productos importados.`
                  : LATER}
              </p>
            </details>
            <details>
              <summary>¿Puedo pagar con tarjeta?</summary>
              <p>
                Por ahora pagas por transferencia. Te enviamos los datos por WhatsApp cuando confirmamos
                el pedido.
              </p>
            </details>
            <details>
              <summary>¿Qué hago si mi pedido se atrasa?</summary>
              <p>Escríbenos por WhatsApp y revisamos el seguimiento contigo.</p>
            </details>
          </div>
        </section>
        <section className="chile-end">
          <div className="w">
            <h2>¿A qué región va tu pedido?</h2>
            <a className="go press" href="#productos">
              Ver productos
            </a>
          </div>
        </section>
      </main>
      <Footer />
      <p className="w credit">
        Relieve: Terrain Tiles (Mapzen, SRTM, GMTED2010, ETOPO1). Contorno: Natural Earth. Las figuras no
        están a escala.
      </p>
      <AdsConsent />
    </div>
  )
}
