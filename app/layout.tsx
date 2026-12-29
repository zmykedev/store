import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"
import "@fontsource-variable/space-grotesk"
import "./globals.css"
import { SITE } from "@/lib/site"
export const metadata: Metadata = {
  title: "Premium Store Max — Todo en un solo lugar",
  description: "Descubre productos para tu hogar, tecnología y mucho más.",
  icons: { icon: "/premium-max.svg" },
  metadataBase: new URL(SITE),
}
export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 }
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CL">
      <body>{children}</body>
    </html>
  )
}
