import "@testing-library/jest-dom/vitest"
import { afterEach, beforeEach, vi } from "vitest"
import { cleanup, configure } from "@testing-library/react"
import { forgetTerms } from "@/components/terms"
import { features } from "@/lib/features"
import { forgetPixel } from "@/lib/pixel"
import { setCatalog } from "@/lib/store"
import { demo, demoTerms } from "./demo"
// Next la reemplaza al compilar: fuera de ahí no existe.
vi.mock("next/font/local", () => ({ default: () => ({ variable: "letra" }) }))
// En los equipos de CI la portada completa puede tardar más de 1 s en dibujarse y consultarse.
configure({ asyncUtilTimeout: 5_000 })
if (typeof window !== "undefined") {
  class Resize {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.assign(window, {
    ResizeObserver: Resize,
    IntersectionObserver: Resize,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  })
  Object.assign(HTMLElement.prototype, {
    scrollIntoView: vi.fn(),
    setPointerCapture: vi.fn(),
    releasePointerCapture: vi.fn(),
    hasPointerCapture: () => false,
  })
  beforeEach(() => {
    localStorage.clear()
    // El píxel real no se usa en las pruebas; tests/pixel.test.tsx pone uno de ejemplo.
    features.metaPixel = ""
    setCatalog(demo)
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      if (url === "/api/catalog") return { ok: true, json: async () => demo } as Response
      if (url === "/api/tienda") return { ok: true, json: async () => demoTerms } as Response
      throw new Error("Sin conexión en las pruebas: " + url)
    })
    window.history.replaceState(null, "", "/")
  })
  afterEach(() => {
    cleanup()
    forgetTerms()
    forgetPixel()
    vi.unstubAllGlobals()
  })
}
