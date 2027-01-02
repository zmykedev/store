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
// Bun carga este archivo una sola vez para todas las pruebas, y algunas corren sin DOM
// (`@vitest-environment node`): por eso cada paso revisa si hay `window`.
const dom = () => typeof window !== "undefined"
const ready = new WeakSet<object>()
const prepare = () => {
  if (ready.has(window)) return
  ready.add(window)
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
}
beforeEach(() => {
  if (!dom()) return
  prepare()
  // Espías nuevos en cada prueba: restoreMocks deja sin llamadas los de la prueba anterior.
  Object.assign(HTMLElement.prototype, {
    scrollIntoView: vi.fn(),
    setPointerCapture: vi.fn(),
    releasePointerCapture: vi.fn(),
    hasPointerCapture: () => false,
  })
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
  if (!dom()) return
  cleanup()
  forgetTerms()
  forgetPixel()
  vi.unstubAllGlobals()
})
