"use client"
import { useEffect } from "react"
import { PACK_ID } from "@/lib/pack"
import { Logo } from "./brand"
import { BuyBox, SizeGuide, usePack } from "./pack-buy"
import { Purchase, useShop } from "./shop"
import { AdsConsent } from "./ads"
import { trackProduct } from "@/lib/pixel"
import { Footer, useTerms } from "./terms"
import { POLICIES, RETURN_DAYS, WARRANTY_MONTHS, deliveryTime } from "@/lib/terms"
import { useCatalog } from "./use-catalog"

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
export function Questions({ price, single }: { price: string; single: string }) {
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
        <details>
          <summary>¿Tienen garantía?</summary>
          <p>Sí, {WARRANTY_MONTHS} meses de garantía legal.</p>
        </details>
      </div>
    </section>
  )
}
export function PackLanding() {
  const catalog = useCatalog()
  const loaded = catalog.state === "ready"
  const shop = useShop(loaded)
  const pack = usePack(shop, catalog)
  const { price, single } = pack
  useEffect(() => {
    if (loaded) trackProduct(PACK_ID)
  }, [loaded])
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
        <BuyBox pack={pack} shop={shop} />
        <SizeGuide pack={pack} />
        <Benefits />
        <Questions price={price} single={single} />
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
