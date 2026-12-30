import type { Viewport } from "next"
import { Store } from "@/components/store"
/** La barra del navegador toma el color de la arena de la portada. */
export const viewport: Viewport = { themeColor: "#ecdcbc" }
export default function Home() {
  return (
    <>
      {/* Son fondos de components/shore.css: sin esto, el navegador los descubre al final. */}
      <link
        rel="preload"
        as="image"
        href="/images/portada/orilla-telefono.webp"
        media="(max-width: 800px) and (orientation: portrait)"
        fetchPriority="high"
      />
      <link
        rel="preload"
        as="image"
        href="/images/portada/orilla.webp"
        media="(min-width: 800.1px), (orientation: landscape)"
        fetchPriority="high"
      />
      <Store />
    </>
  )
}
