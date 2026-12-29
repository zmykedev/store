import { PackLanding } from "@/components/pack-landing"
import { PACK_IMAGE, PACK_PAGE, PACK_PRICE, PAIR_IMAGE, SINGLE_PRICE } from "@/lib/pack"
import { SITE } from "@/lib/site"
export const metadata = {
  title: "Zapatillas de Agua Unisex para Playa y Piscina, 1 par o pack de 3",
  description:
    "Zapatillas de agua para playa, río y piscina, por par o en pack de 3. Secado rápido, suela antideslizante y tallas 36 a 45 a elección. Envío a todo Chile.",
  alternates: { canonical: PACK_PAGE },
  openGraph: { images: [PACK_IMAGE], locale: "es_CL", type: "website" },
}
/**
 * Ficha del producto para Google (datos estructurados). Usa los precios de apertura de `lib/pack.ts`:
 * si el precio cambia en la administración, hay que cambiarlo también ahí, o Google mostrará el antiguo.
 */
export const product = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: "Zapatillas de Agua Unisex",
  description:
    "Zapatillas de agua livianas para playa, río y piscina. Tela de secado rápido, suela antideslizante, tallas 36 a 45. Se venden por par o en pack de 3.",
  image: [SITE + PACK_IMAGE, SITE + PAIR_IMAGE],
  offers: {
    "@type": "AggregateOffer",
    priceCurrency: "CLP",
    lowPrice: SINGLE_PRICE,
    highPrice: PACK_PRICE,
    offerCount: 2,
    availability: "https://schema.org/InStock",
    url: SITE + PACK_PAGE,
  },
}
export default function Pack() {
  return (
    <>
      <script
        type="application/ld+json"
        // Texto fijo escrito aquí, sin datos del visitante: se escapa "<" para que no cierre la etiqueta.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(product).replace(/</g, "\\u003c") }}
      />
      <PackLanding />
    </>
  )
}
