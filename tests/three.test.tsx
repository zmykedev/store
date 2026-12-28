import { expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { pattern } from "@/components/three/pattern"
import { paint } from "@/components/three/software"
import Viewer from "@/components/three/viewer"
import { demo } from "./demo"
import { products, setCatalog } from "@/lib/store"
setCatalog(demo)

const pixels = (size: number, fill = 0) => ({
  width: size,
  height: size,
  data: new Uint8ClampedArray(size * size * 4).fill(fill),
})
it.each(products.filter((p) => p.shape))(
  "modela $name con volumen, textura válida y proyección lateral distinta",
  (p) => {
    const parts = pattern(p)
    expect(parts.length).toBeGreaterThanOrEqual(3)
    parts.forEach((part) => part.computeBoundingBox())
    expect(
      Math.max(...parts.map((part) => part.boundingBox!.max.z)) -
        Math.min(...parts.map((part) => part.boundingBox!.min.z)),
    ).toBeGreaterThan(0.5)
    for (const mesh of parts) {
      mesh.computeBoundingBox()
      const bounds = mesh.boundingBox!
      expect(bounds.max.z - bounds.min.z).toBeGreaterThan(0)
      expect(mesh.attributes.position.array.every(Number.isFinite)).toBe(true)
      expect(mesh.attributes.uv.array.every((n) => n >= -0.001 && n <= 1.001)).toBe(true)
      expect(mesh.attributes.normal.array.every(Number.isFinite)).toBe(true)
    }
    const front = pixels(160),
      side = pixels(160),
      source = pixels(32, 210)
    paint(front, source, parts, 0, 1)
    paint(side, source, parts, Math.PI * 0.5, 1)
    expect(front.data.filter((v) => v === 255).length).toBeGreaterThan(3100)
    expect(front.data.some((v, i) => v !== side.data[i])).toBe(true)
    expect(side.data.some((v) => v > 0 && v < 255)).toBe(true)
    parts.forEach((mesh) => mesh.dispose())
  },
)
it("gira con puntero y teclado, amplía y dibuja sin un contexto WebGL", async () => {
  const ctx = {
    drawImage: vi.fn(),
    getImageData: () => pixels(20, 211),
    createImageData: () => pixels(80),
    putImageData: vi.fn(),
  }
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(((type: string) =>
    type === "2d" ? ctx : null) as unknown as HTMLCanvasElement["getContext"])
  class FakeImage {
    width = 20
    height = 20
    onload?: () => void
    set src(_: string) {
      queueMicrotask(() => this.onload?.())
    }
  }
  vi.stubGlobal("Image", FakeImage)
  render(<Viewer product={products[0]} />)
  await waitFor(() => expect(ctx.putImageData).toHaveBeenCalled())
  const stage = screen.getByRole("slider")
  const rotate = (key: string) => fireEvent.keyDown(stage, { key })
  const angle = () => Number(stage.getAttribute("aria-valuenow"))
  const click = (name: string) => fireEvent.click(screen.getByLabelText(name))
  expect(angle()).toBe(351)
  rotate("ArrowRight")
  expect(angle()).toBe(13)
  rotate("ArrowLeft")
  expect(angle()).toBe(351)
  click("Girar a la izquierda")
  expect(angle()).toBe(306)
  click("Girar a la derecha")
  expect(angle()).toBe(351)
  click("Ver lado opuesto")
  expect(angle()).toBe(171)
  fireEvent.pointerDown(stage, { pointerId: 1, clientX: 25 })
  fireEvent.pointerMove(stage, { pointerId: 1, clientX: 85 })
  fireEvent.lostPointerCapture(stage)
  expect(angle()).toBe(222)
  click("Alejar")
  expect(screen.getByLabelText("Alejar")).toBeDisabled()
  for (let i = 0; i < 6; i++) click("Acercar")
  expect(screen.getByLabelText("Acercar")).toBeDisabled()
})
