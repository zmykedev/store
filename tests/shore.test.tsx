import { expect, it, vi } from "vitest"
import { fireEvent, screen, within } from "@testing-library/react"
import Home from "@/app/page"
import { PACK_ID, PACK_PAGE, packSize } from "@/lib/pack"
import { readSession } from "@/lib/store"
import { demo } from "./demo"
import { nextCatalog, show } from "./show"

const shoes = demo.at(-1)!
const alone = async () => {
  nextCatalog(Response.json([shoes]))
  return show(<Home />)
}
const button = (name: string) => screen.getByRole("button", { name })
const cta = () => screen.getAllByRole("link", { name: "Elegir mis tallas" })[0]

it("con las zapatillas como único producto, se compran desde la portada", async () => {
  await alone()
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Del agua a.la.arena/)
  expect(cta()).toHaveAttribute("href", "#comprar")
  expect(screen.queryByRole("heading", { name: "Productos" })).toBeNull()
  // Los enlaces de otras páginas a /#productos llegan a la compra.
  const buy = within(document.getElementById("productos")!)
  expect(buy.getByText("$38.980")).toBeVisible()
  fireEvent.click(buy.getByRole("button", { name: /^1 par/ }))
  expect(buy.getByText("$18.980")).toBeVisible()
  fireEvent.click(buy.getByRole("button", { name: /^Pack de 3 pares/ }))
  for (const n of [1, 2, 3]) fireEvent.click(button("Par " + n))
  fireEvent.click(button("Comprar ahora"))
  expect(screen.getByRole("dialog")).toBeVisible()
  const size = packSize(["40-41", "40-41", "40-41"])
  expect(readSession().bag).toEqual([{ id: PACK_ID, size, quantity: 1 }])
})
it("con más productos, la portada suma el catálogo y lleva a la página de las zapatillas", async () => {
  await show(<Home />)
  expect(cta()).toHaveAttribute("href", PACK_PAGE)
  expect(screen.getByRole("heading", { name: "Productos" })).toBeVisible()
  expect(document.getElementById("comprar")).toBeNull()
})
it("si las zapatillas están ocultas, no las promociona", async () => {
  nextCatalog(Response.json(demo.slice(0, 2)))
  await show(<Home />)
  expect(screen.queryByText(/Del agua a/)).toBeNull()
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Todo en un solo lugar.")
})
it("sin 3D muestra una imagen fija de cada vista", async () => {
  await alone()
  fireEvent.click(button("Suela"))
  expect(button("Suela")).toHaveAttribute("aria-pressed", "true")
  expect(screen.getByRole("img", { name: "Ilustración de la zapatilla: suela" })).toHaveClass(
    "scene-suela",
  )
  expect(screen.getByText("Suela antideslizante.")).toBeVisible()
  expect(screen.queryByText(/Arrastra para girar/)).toBeNull()
})
/** Las escenas están a la vista, en un equipo con o sin tarjeta de video. */
const watch = (gpu: string) => {
  const context = vi
    .spyOn(HTMLCanvasElement.prototype, "getContext")
    .mockReturnValue((gpu && { getExtension: () => null, getParameter: () => gpu }) as never)
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(private seen: (entries: object[]) => void) {}
      observe() {
        this.seen([{ isIntersecting: true }])
      }
      disconnect() {}
    },
  )
  return context
}
it.each(["", "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))"])(
  "sin tarjeta de video (%s) no descarga el 3D: lo dibujaría el procesador y trabaría la página",
  async (gpu) => {
    const open = vi.fn()
    vi.doMock("@/components/three/shore", () => ({ open }))
    const context = watch(gpu)
    vi.resetModules()
    const { default: Fresh } = await import("@/app/page")
    nextCatalog(Response.json([shoes]))
    await show(<Fresh />)
    expect(context).toHaveBeenCalledWith("webgl2", { failIfMajorPerformanceCaveat: true })
    expect(open).not.toHaveBeenCalled()
    expect(screen.getByRole("img", { name: "Ilustración de la zapatilla: de lado" })).toBeVisible()
    vi.doUnmock("@/components/three/shore")
    vi.resetModules()
  },
)
it("con 3D, la zapatilla gira con los botones, el puntero y el teclado", async () => {
  const stage = { pose: vi.fn(), turn: vi.fn(), close: vi.fn() }
  const open = vi.fn(async () => stage)
  vi.doMock("@/components/three/shore", () => ({ open }))
  watch("Apple GPU")
  const { unmount } = await alone()
  const model = await screen.findByRole("img", { name: /^Modelo 3D/ })
  fireEvent.click(button("Desde arriba"))
  expect(stage.pose).toHaveBeenCalledWith("arriba")
  fireEvent.keyDown(model, { key: "ArrowRight" })
  expect(stage.turn).toHaveBeenLastCalledWith(0.25, 0)
  expect(button("Desde arriba")).toHaveAttribute("aria-pressed", "false")
  fireEvent.pointerDown(model, { clientX: 10, clientY: 10, pointerId: 1 })
  fireEvent.pointerMove(model, { clientX: 110, clientY: 10, pointerId: 1 })
  fireEvent.pointerUp(model)
  const turns = stage.turn.mock.calls.length
  fireEvent.pointerMove(model, { clientX: 300, clientY: 10, pointerId: 1 })
  expect(stage.turn).toHaveBeenCalledTimes(turns)
  unmount()
  expect(stage.close).toHaveBeenCalledTimes(open.mock.calls.length)
  vi.doUnmock("@/components/three/shore")
})
