import "@testing-library/jest-dom/vitest"
import { afterEach, beforeEach, vi } from "vitest"
import { cleanup } from "@testing-library/react"
import { setCatalog } from "@/lib/store"
import { demo } from "./demo"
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
    setCatalog(demo)
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      if (url === "/api/catalog") return { ok: true, json: async () => demo } as Response
      throw new Error("Sin conexión en las pruebas: " + url)
    })
    window.history.replaceState(null, "", "/")
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })
}
