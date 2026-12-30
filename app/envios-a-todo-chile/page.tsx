import type { Viewport } from "next"
import { ChileLanding } from "@/components/chile"
export const metadata = {
  title: "Envíos a todo Chile | Premium Store Max",
  description:
    "Compra en línea y recibe en cualquier región, de Arica a Punta Arenas. Pides por WhatsApp y pagas por transferencia.",
}
/** La barra del navegador toma el color del mar de la portada. */
export const viewport: Viewport = { themeColor: "#12363a" }
export default function Page() {
  return (
    <>
      {/* Son fondos de components/chile.css: sin esto, el navegador los descubre al final. */}
      <link
        rel="preload"
        as="image"
        href="/images/envios/pais-telefono.webp"
        media="(max-width: 800px)"
        fetchPriority="high"
      />
      <link
        rel="preload"
        as="image"
        href="/images/envios/pais.webp"
        media="(min-width: 800.1px)"
        fetchPriority="high"
      />
      <ChileLanding />
    </>
  )
}
