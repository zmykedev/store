import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"
import "@fontsource/anton/latin-400.css"
import "@fontsource-variable/space-grotesk"
import "./globals.css"
export const metadata: Metadata = {
  title: "Premium Store Max — Todo en un solo lugar",
  description: "Descubre productos para tu hogar, tecnología y mucho más.",
  icons: { icon: "/premium-max.svg" },
  robots: { index: false, follow: false },
}
export const viewport: Viewport = { themeColor: "#f7f8f5", width: "device-width", initialScale: 1 }
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CL">
      <body>{children}</body>
    </html>
  )
}
