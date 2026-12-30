import { expect, it, vi } from "vitest"
import { fireEvent, render, screen, within } from "@testing-library/react"
import Home from "@/app/page"
import Page from "@/app/envios-a-todo-chile/page"
import { CHILE_PAGE, arrival, businessDay, capitals, stops } from "@/lib/chile"
import { regions } from "@/lib/comunas"
import { PACK_ID, PACK_PAGE } from "@/lib/pack"
import { noTerms, type Terms } from "@/lib/terms"
import { demo, demoTerms } from "./demo"
import { nextCatalog, show } from "./show"

const button = (name: string) => screen.getByRole("button", { name })
const withTerms = (terms: Terms) => {
  const usual = vi.mocked(fetch).getMockImplementation()!
  vi.mocked(fetch).mockImplementation(async (url, init) =>
    url === "/api/tienda" ? Response.json(terms) : usual(url, init),
  )
}
const flat = { ...demoTerms, shipping: { ...demoTerms.shipping!, regions: {} } }

it("tiene las mismas 16 regiones que el formulario de compra, cada una en el mapa", () => {
  expect(stops.map((s) => s.region).sort()).toEqual([...regions].sort())
  expect(stops.map((s) => s.id).sort()).toEqual(Object.keys(capitals).sort())
})
it("cuenta días hábiles sin fines de semana ni feriados fijos", () => {
  // Miércoles 30 de diciembre: el viernes 1 de enero es feriado.
  const day = businessDay(new Date(2026, 11, 30, 23, 59), 2)
  expect([day.getDate(), day.getMonth()]).toEqual([4, 0])
})
it("el calendario va de lunes a viernes y marca cada día", () => {
  const { first, last, days } = arrival(new Date(2026, 11, 30, 15), 10, 20)
  expect(first).toEqual(new Date(2027, 0, 14))
  expect(last).toEqual(new Date(2027, 0, 28))
  expect(days).toHaveLength(25)
  expect(days.slice(0, 5).map((d) => d.kind)).toEqual(["past", "past", "today", "wait", "holiday"])
  expect(days.filter((d) => d.kind === "arrives")).toHaveLength(11)
})
it.each([2, 3])("en fin de semana (%i de enero) parte el lunes siguiente", (date) => {
  const { days } = arrival(new Date(2027, 0, date), 1, 3)
  expect(days[0]).toEqual({ date: new Date(2027, 0, 4), kind: "arrives" })
  expect(days).toHaveLength(5)
})
it("muestra el envío guardado en la administración para la región elegida", async () => {
  await show(<Page />)
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Llegamos a todo Chile.")
  const cost = within(screen.getByText(/^Envío a Santiago/).parentElement!)
  expect(cost.getByText("$3.990")).toBeVisible()
  expect(cost.getByText(/10 a 20 días hábiles/)).toBeVisible()
  fireEvent.click(button("Aysén"))
  expect(button("Aysén")).toHaveAttribute("aria-pressed", "true")
  expect(cost.getByText("$9.990")).toBeVisible()
  // Con un precio distinto en una región, no dice que cuesta lo mismo.
  expect(screen.queryByText(/cuesta lo.mismo/)).toBeNull()
})
it("dice que cuesta lo mismo solo si es así", async () => {
  withTerms(flat)
  await show(<Page />)
  expect(screen.getByRole("heading", { name: /El envío cuesta lo.mismo/ })).toBeVisible()
})
it("calcula el total y lo que falta para el envío gratis", async () => {
  await show(<Page />)
  const amount = screen.getByRole("slider", { name: /Tu compra/ })
  fireEvent.change(amount, { target: { value: "50000" } })
  expect(screen.getByText("$53.990")).toBeVisible()
  expect(screen.getByText("Te faltan $30.000 para el envío gratis.")).toBeVisible()
  fireEvent.change(amount, { target: { value: "80000" } })
  expect(screen.getByText("Gratis")).toBeVisible()
  expect(screen.getByText("Tu envío es gratis.")).toBeVisible()
})
it("sin condiciones guardadas no promete precio, plazo ni fechas", async () => {
  withTerms(noTerms)
  await show(<Page />)
  expect(screen.getAllByText(/Publicaremos el costo/)[0]).toBeVisible()
  expect(screen.queryByRole("slider")).toBeNull()
  expect(screen.queryByRole("img", { name: /Calendario/ })).toBeNull()
  expect(screen.queryByText(/envío de vuelta/)).toBeNull()
})
it.each([
  ["store", /Nosotros pagamos el envío de vuelta/],
  ["customer", /El envío de vuelta lo pagas tú/],
] as const)("explica quién paga la devolución (%s)", async (paidBy, text) => {
  withTerms({ ...flat, returns: { paidBy } })
  await show(<Page />)
  expect(screen.getByText(text)).toBeVisible()
})
it("lleva a las zapatillas, y al resto solo si hay más productos", async () => {
  nextCatalog(Response.json(demo.filter((p) => p.id === PACK_ID)))
  const { unmount } = await show(<Page />)
  expect(screen.getByRole("link", { name: "Elegir mis tallas" })).toHaveAttribute("href", PACK_PAGE)
  expect(screen.queryByRole("link", { name: "Ver todos los productos" })).toBeNull()
  unmount()
  nextCatalog(Response.json(demo.filter((p) => p.id !== PACK_ID)))
  await show(<Page />)
  expect(screen.queryByRole("link", { name: "Elegir mis tallas" })).toBeNull()
  expect(screen.getByRole("link", { name: "Ver todos los productos" })).toBeVisible()
})
it("la portada y esta landing se enlazan entre sí", async () => {
  const { unmount } = await show(<Home />)
  expect(screen.getAllByRole("link", { name: "Envíos a todo Chile" })[0]).toHaveAttribute(
    "href",
    CHILE_PAGE,
  )
  unmount()
  await show(<Page />)
  expect(screen.getByRole("link", { name: "Ver tienda" })).toHaveAttribute("href", "/")
})
it("con 3D, el paquete viaja a la región y la caja sigue los pasos", async () => {
  const go = vi.fn()
  const open = vi.fn(async () => ({ go, close: vi.fn() }))
  vi.doMock("@/components/three/chile", () => ({ open }))
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    getExtension: () => null,
    getParameter: () => "Apple GPU",
  } as never)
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
  render(<Page />)
  await vi.waitFor(() => expect(go).toHaveBeenCalledWith("metropolitana"))
  fireEvent.click(button("Magallanes"))
  expect(go).toHaveBeenLastCalledWith("magallanes")
  fireEvent.click(button(/^Nos envías el pedido/ as never))
  expect(go).toHaveBeenLastCalledWith("2")
  vi.doUnmock("@/components/three/chile")
})
