"use client"
import { useEffect, type ReactNode } from "react"
import {
  HOURS,
  RETURN_DAYS,
  WARRANTY_MONTHS,
  deliveryTime,
  noTerms,
  phone,
  whatsappLink,
  type Terms,
} from "@/lib/terms"
import { money } from "@/lib/store"
import { AdsPrivacy } from "./ads"
import { Logo } from "./brand"
import { Footer, useTerms } from "./terms"

const topics = [
  ["despacho", "Despacho"],
  ["pago", "Pago"],
  ["devoluciones", "Cambios y devoluciones"],
  ["garantia", "Garantía legal"],
  ["privacidad", "Privacidad"],
  ["vendedor", "Quién vende"],
] as const
/** Un dato que el dueño aún no guarda. Se dice que falta, en vez de prometer algo sin confirmar. */
const Pending = ({ children }: { children: ReactNode }) => <p className="pending">{children}</p>

function Contact({ whatsapp, seller }: Terms) {
  if (!whatsapp && !seller) return <Pending>Publicaremos el contacto antes de abrir las ventas.</Pending>
  return (
    <ul>
      {whatsapp && (
        <li>
          WhatsApp: <a href={whatsappLink(whatsapp)}>{phone(whatsapp)}</a>. {HOURS}.
        </li>
      )}
      {seller && (
        <li>
          Correo: <a href={"mailto:" + seller.email}>{seller.email}</a>
        </li>
      )}
    </ul>
  )
}
function Delivery({ shipping }: Terms) {
  if (!shipping)
    return <Pending>Publicaremos el costo y el plazo de despacho antes de abrir las ventas.</Pending>
  const own = Object.entries(shipping.regions).filter(([, price]) => price !== shipping.price)
  return (
    <>
      <p>
        El despacho {own.length ? "" : "a todo Chile "}cuesta {money(shipping.price)}
        {own.length ? ", salvo en estas regiones:" : "."}
      </p>
      {own.length > 0 && (
        <ul>
          {own.map(([region, price]) => (
            <li key={region}>
              {region}: {money(price)}
            </li>
          ))}
        </ul>
      )}
      {shipping.freeFrom !== null && <p>Es gratis en compras desde {money(shipping.freeFrom)}.</p>}
      <p>
        Tu pedido llega en un plazo de {deliveryTime(shipping)}, contados desde que confirmamos tu pago.
      </p>
    </>
  )
}
export function Policies() {
  const loaded = useTerms()
  const terms = loaded ?? noTerms
  const { seller, returns } = terms
  // Los textos crecen al llegar las condiciones: sin esto, un enlace a una sección quedaría corrido.
  useEffect(() => {
    if (loaded && location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" })
  }, [loaded])
  return (
    <div className="pg">
      <header className="w head">
        <Logo />
        <a className="to-shop" href="/#productos">
          Ver tienda
        </a>
      </header>
      <main className="w pol">
        <h1>Políticas de la tienda</h1>
        <nav aria-label="Secciones">
          {topics.map(([id, name]) => (
            <a key={id} href={"#" + id}>
              {name}
            </a>
          ))}
        </nav>
        {!loaded ? (
          <p role="status">Cargando…</p>
        ) : (
          <>
            <section id="despacho">
              <h2>Despacho</h2>
              <Delivery {...terms} />
              <p>
                Muchos productos son importados y se envían desde el extranjero. Si tu pedido se atrasa,
                escríbenos y revisamos el seguimiento contigo.
              </p>
            </section>
            <section id="pago">
              <h2>Pago</h2>
              <p>
                Pagas por transferencia bancaria. Cuando confirmamos tu pedido, te enviamos los datos de
                la cuenta por WhatsApp. No los publicamos en la tienda.
              </p>
              <p>
                Los precios están en pesos chilenos e incluyen IVA. El total del pedido suma el despacho.
              </p>
            </section>
            <section id="devoluciones">
              <h2>Cambios y devoluciones</h2>
              <p>
                Puedes arrepentirte de tu compra hasta {RETURN_DAYS} días después de recibir el producto,
                sin dar un motivo. Si no te enviamos la confirmación escrita de tu compra, el plazo es de
                90 días.
              </p>
              <ol>
                <li>Escríbenos dentro del plazo e indica tu número de pedido.</li>
                <li>
                  Devuelve el producto sin daños, con sus accesorios y su embalaje original en buen
                  estado. Puedes abrirlo y probarlo.
                </li>
                <li>
                  Te devolvemos lo que pagaste lo antes posible, y siempre antes de 45 días desde tu
                  aviso.
                </li>
              </ol>
              {returns ? (
                <p>
                  {returns.paidBy === "store"
                    ? "Nosotros pagamos el envío de la devolución."
                    : "El envío de la devolución lo pagas tú, salvo que el producto tenga una falla o no sea el que pediste."}
                </p>
              ) : (
                <Pending>
                  Publicaremos quién paga el envío de la devolución antes de abrir las ventas.
                </Pending>
              )}
              <p>Si quieres otra talla o color, escríbenos y te decimos si está disponible.</p>
            </section>
            <section id="garantia">
              <h2>Garantía legal</h2>
              <p>
                Si un producto nuevo llega con una falla o deja de funcionar, tienes {WARRANTY_MONTHS}{" "}
                meses desde que lo recibes para elegir entre cambio, reparación gratis o devolución de tu
                dinero. Nosotros respondemos y pagamos el envío. No cubre daños causados por mal uso.
              </p>
            </section>
            <section id="privacidad">
              <h2>Privacidad</h2>
              <h3>Qué datos usamos</h3>
              <p>
                Para un pedido usamos tu nombre, teléfono y dirección, dónde dejar el paquete y el
                detalle de tu compra. Los usamos para confirmar, cobrar y entregar el pedido, y para
                responder por cambios y garantías.
              </p>
              <p>
                El carro y los favoritos se guardan en tu navegador. Para proteger la tienda, el servidor
                usa tu dirección IP para limitar la cantidad de peticiones.
              </p>
              <h3>Con quién los compartimos</h3>
              <ul>
                <li>
                  Con el proveedor y la empresa de transporte, solo lo necesario para la entrega. Si el
                  producto viene del extranjero, tus datos de entrega se envían a ese país.
                </li>
                <li>Con Render, que aloja la tienda y su base de datos.</li>
                <li>Con WhatsApp, cuando nos escribes por ahí.</li>
                <li>Con una autoridad, si la ley lo exige.</li>
              </ul>
              <p>No vendemos tus datos.</p>
              <AdsPrivacy />
              <h3>Cuánto tiempo los guardamos</h3>
              <p>
                El tiempo necesario para entregar tu pedido, responder por la garantía y cumplir
                obligaciones legales y tributarias.
              </p>
              <h3>Tus derechos</h3>
              <p>
                Puedes pedirnos gratis ver, corregir o eliminar tus datos, según la Ley 19.628. Podemos
                conservar los que la ley nos obligue a guardar.
              </p>
            </section>
            <section id="vendedor">
              <h2>Quién vende</h2>
              {seller ? (
                <ul>
                  <li>{seller.name}</li>
                  <li>RUT: {seller.rut}</li>
                  {seller.representative && <li>Representante legal: {seller.representative}</li>}
                  <li>Domicilio: {seller.address}</li>
                </ul>
              ) : (
                <Pending>Publicaremos los datos del vendedor antes de abrir las ventas.</Pending>
              )}
              <h3>Contacto</h3>
              <Contact {...terms} />
              <p>
                Si no quedas conforme con nuestra respuesta, puedes reclamar en{" "}
                <a href="https://www.sernac.cl">SERNAC</a>.
              </p>
            </section>
          </>
        )}
      </main>
      <Footer>
        <a href="/">Ir a la tienda</a>
      </Footer>
    </div>
  )
}
