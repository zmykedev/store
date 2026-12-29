import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"
import "@fontsource-variable/space-grotesk"
import "./globals.css"
export const metadata: Metadata = {
  title: "Premium Store Max | Todo en un solo lugar",
  description: "Compra desde cualquier región de Chile. Pides por WhatsApp y pagas por transferencia.",
  icons: { icon: "/premium-max.svg" },
  robots: { index: false, follow: false },
}
export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 }
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CL">
      <body>{children}</body>
    </html>
  )
}
