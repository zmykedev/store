import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"
import localFont from "next/font/local"
import "./globals.css"
/** Se precarga, y mientras llega, la letra de reemplazo ocupa lo mismo para que el texto no salte. */
const font = localFont({
  src: "../node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2",
  weight: "300 700",
  variable: "--letra",
})
export const metadata: Metadata = {
  title: "Premium Store Max | Todo en un solo lugar",
  description: "Compra desde cualquier región de Chile. Pides por WhatsApp y pagas por transferencia.",
  icons: { icon: "/premium-max.svg" },
  robots: { index: false, follow: false },
}
export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 }
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CL" className={font.variable}>
      <body>{children}</body>
    </html>
  )
}
