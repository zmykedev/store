import type { Viewport } from "next"
import { Store } from "@/components/store"
/** La barra del navegador toma el color de la arena de la portada. */
export const viewport: Viewport = { themeColor: "#ecdcbc" }
export default function Home() {
  return <Store />
}
