"use client"
import { useEffect, useState } from "react"
import { MessageCircle } from "lucide-react"
import { money } from "@/lib/store"
import {
  HOURS,
  POLICIES,
  deliveryTime,
  noTerms,
  shippingFor,
  whatsappLink,
  type Terms,
} from "@/lib/terms"

let request: Promise<Terms> | undefined
/** Una sola petición por página, compartida por todos los componentes. Sin servidor, no hay condiciones. */
export function loadTerms() {
  request ??= fetch("/api/tienda")
    .then(async (response) => {
      if (!response.ok) throw new Error(String(response.status))
      return { ...noTerms, ...((await response.json()) as Partial<Terms>) }
    })
    .catch(() => {
      request = undefined
      return noTerms
    })
  return request
}
/** Para las pruebas: la petición guardada no debe pasar de una a otra. */
export const forgetTerms = () => {
  request = undefined
}
/** Las condiciones de la tienda, o undefined mientras cargan. */
export function useTerms() {
  const [terms, setTerms] = useState<Terms>()
  useEffect(() => {
    let active = true
    void loadTerms().then((loaded) => active && setTerms(loaded))
    return () => {
      active = false
    }
  }, [])
  return terms
}
/** Costo del envío para la ficha de un producto. */
export function ShippingFact({ region }: { region: string }) {
  const shipping = useTerms()?.shipping
  if (!shipping)
    return (
      <p>
        <b>Envío a todo Chile</b>
        Publicaremos el costo antes de abrir las ventas.
      </p>
    )
  // Con precios distintos y sin región elegida, el general podría no ser el que paga este cliente.
  const varies = !region && Object.values(shipping.regions).some((price) => price !== shipping.price)
  return (
    <p>
      <b>
        Envío a {region || "todo Chile"}: {varies && "desde "}
        {money(
          region
            ? shippingFor(-1, region, { shipping })!
            : Math.min(shipping.price, ...Object.values(shipping.regions)),
        )}
      </b>
      {shipping.freeFrom !== null && `Gratis en compras desde ${money(shipping.freeFrom)}.`}
    </p>
  )
}
export function DeliveryFact() {
  const shipping = useTerms()?.shipping
  return (
    <p>
      <b>{shipping ? "Llega en " + deliveryTime(shipping) : "Producto importado"}</b>
      {shipping ? "Es un producto importado." : "Publicaremos el plazo antes de abrir las ventas."}
    </p>
  )
}
export function WhatsAppButton() {
  const number = useTerms()?.whatsapp
  if (!number) return null
  return (
    <a
      className="wsp press"
      href={whatsappLink(number, "Hola, tengo una consulta sobre la tienda.")}
      target="_blank"
      rel="noreferrer"
      aria-label={"Escríbenos por WhatsApp. " + HOURS}
    >
      <MessageCircle size={26} aria-hidden="true" />
      <span>
        <b>Escríbenos</b>
        <span>{HOURS}</span>
      </span>
    </a>
  )
}
export function Footer({ children }: { children?: React.ReactNode }) {
  const seller = useTerms()?.seller
  return (
    <>
      <footer className="w foot">
        <span>
          Premium Store Max © 2026, Santiago, Chile
          {seller && (
            <small>
              {seller.name}, RUT {seller.rut}
            </small>
          )}
        </span>
        <a href={POLICIES}>Políticas</a>
        <a href={POLICIES + "#privacidad"}>Privacidad</a>
        {children}
      </footer>
      <WhatsAppButton />
    </>
  )
}
