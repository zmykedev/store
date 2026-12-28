import "@testing-library/jest-dom/vitest"
import { afterEach, beforeEach, vi } from "vitest"
import { cleanup } from "@testing-library/react"
import { forgetTerms } from "@/components/terms"
import { forgetPixel } from "@/lib/pixel"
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
    window.history.replaceState(null, "", "/")
  })
  afterEach(() => {
    cleanup()
    forgetTerms()
    forgetPixel()
    vi.unstubAllGlobals()
  })
}
