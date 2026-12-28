import { beforeEach, describe, it, expect, vi } from "vitest"
import { features } from "@/lib/features"
import { act, within, render, screen, fireEvent, waitFor } from "@testing-library/react"
import Home from "@/app/page"
import { forgetTerms } from "@/components/terms"
import { MAX, readSession } from "@/lib/store"
const btn = (name: string | RegExp) => screen.getByRole("button", { name })
const click = (name: string | RegExp) => fireEvent.click(btn(name))
const dialog = () => within(screen.getByRole("dialog"))
const hit = (name: string) => fireEvent.click(dialog().getByRole("button", { name }))
const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
const close = () => {
  hit("Cerrar")
  return closed()
}
const cards = () => screen.queryAllByRole("article")
const line = { id: "audio-pro", size: "Grafito", quantity: 1 }
beforeEach(() => {
  forgetTerms()
  const shipping = { price: 3990, freeFrom: 80000, regions: {}, minDays: 5, maxDays: 10 }
  vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
    Response.json({ whatsapp: "56911112222", shipping }),
  )
})
describe("Viaje de compra", () => {
  it("ajusta cantidades en el carro y calcula el envío", async () => {
    render(<Home />)
    click("Agregar al carro: Audífonos inalámbricos")
    expect(screen.queryByRole("dialog")).toBeNull()
    click("Abrir carro, 1 producto")
    expect(await dialog().findByText("$38.980")).toBeVisible()
    expect(dialog().getByText("Te faltan $45.010 para el envío gratis.")).toBeVisible()
    hit("Agregar uno: Audífonos inalámbricos")
    hit("Agregar uno: Audífonos inalámbricos")
    expect(dialog().getByText("Gratis")).toBeVisible()
    hit("Quitar uno: Audífonos inalámbricos")
    expect(readSession().bag[0].quantity).toBe(2)
    await close()
  })
  it("filtra por categoría, favoritos y texto, y ordena", () => {
    render(<Home />)
    expect(cards()).toHaveLength(10)
    click("Oficina")
    expect(cards()).toHaveLength(2)
    fireEvent.click(screen.getByRole("link", { name: /Hogar\s*2 productos/ }))
    expect(btn("Hogar")).toHaveAttribute("aria-pressed", "true")
    click("Favoritos")
    expect(screen.getByText(/Todavía no guardas favoritos/)).toBeVisible()
    click("Ver todos los productos")
    click("Favorito: Vaso térmico 900 ml")
    expect(readSession().likes).toEqual(["termo"])
    click("Favoritos")
    expect(cards()).toHaveLength(1)
    click("Favorito: Vaso térmico 900 ml")
    expect(cards()).toHaveLength(0)
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "nada" } })
    expect(screen.getByText(/No encontramos ese producto/)).toBeVisible()
    click("Ver todos los productos")
    fireEvent.change(screen.getByLabelText("Ordenar productos"), { target: { value: "Menor precio" } })
    expect(cards()[0]).toHaveTextContent("Estuche de viaje")
  })
  it("elige producto y variante en la ficha, y acerca la foto", async () => {
    render(<Home />)
    const detail = within(screen.getByRole("region", { name: "Producto elegido" }))
    fireEvent.click(screen.getByRole("link", { name: "Ver Teclado compacto" }))
    expect(detail.getByRole("heading")).toHaveTextContent("Teclado compacto")
    click("Inglés")
    click("Acercar foto")
    expect(btn("Alejar foto")).toHaveAttribute("aria-pressed", "true")
    click("Agregar al carro")
    expect(readSession().bag).toEqual([{ id: "teclado", size: "Inglés", quantity: 1 }])
    fireEvent.click(detail.getByRole("button", { name: "Ver Lámpara LED de escritorio" }))
    expect(detail.getByAltText("Lámpara LED de escritorio, blanco cálido")).toBeVisible()
  })
  it("oculta la vista 3D mientras está desactivada", () => {
    render(<Home />)
    expect(screen.queryByText("Ver en 3D")).toBeNull()
  })
  it("muestra el modelo 3D al activarlo, solo en productos que lo tienen", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null)
    vi.spyOn(features, "view3d", "get").mockReturnValue(true)
    render(<Home />)
    const detail = within(screen.getByRole("region", { name: "Producto elegido" }))
    fireEvent.click(screen.getByRole("link", { name: "Ver Teclado compacto" }))
    expect(detail.queryByText("Ver en 3D")).toBeNull()
    fireEvent.click(detail.getByRole("button", { name: "Ver Lámpara LED de escritorio" }))
    click("Ver en 3D")
    expect(await screen.findByRole("slider")).toBeVisible()
    click("Ver foto")
    expect(detail.getByAltText("Lámpara LED de escritorio, blanco cálido")).toBeVisible()
  })
  it("agrega los conjuntos completos y los deshace", () => {
    render(<Home />)
    const [home, desk] = screen.getAllByRole("button", { name: "Agregar los 3 al carro" })
    fireEvent.click(home)
    expect(screen.getByText("Agregado al carro: 3 productos en tu carro")).toBeInTheDocument()
    expect(btn("Abrir carro, 3 productos")).toHaveTextContent("$51.970")
    fireEvent.click(desk)
    expect(readSession().bag).toHaveLength(6)
    click("Deshacer")
    expect(readSession().bag.map((l) => l.id)).toEqual(["termo", "lampara", "cesta"])
    expect(btn("Abrir carro, 3 productos")).toHaveFocus()
  })
  it("cambia la cantidad desde la tarjeta sin perder el foco", () => {
    render(<Home />)
    click("Agregar al carro: Mouse inalámbrico")
    expect(btn("Sumar uno: Mouse inalámbrico")).toHaveFocus()
    click("Sumar uno: Mouse inalámbrico")
    expect(readSession().bag[0].quantity).toBe(2)
    click("Restar uno: Mouse inalámbrico")
    click("Quitar del carro: Mouse inalámbrico")
    expect(readSession().bag).toEqual([])
    expect(btn("Agregar al carro: Mouse inalámbrico")).toHaveFocus()
  })
  it("agrega varias unidades desde la ficha y avisa", () => {
    vi.useFakeTimers()
    try {
      render(<Home />)
      click("Sumar uno")
      click("Sumar uno")
      click("Restar uno")
      expect(screen.getByText("2 por $69.980")).toBeVisible()
      click("Agregar al carro")
      expect(readSession().bag).toEqual([{ ...line, quantity: 2 }])
      const notice = screen.getByText("Agregado al carro: Audífonos inalámbricos, 2 unidades")
      expect(btn("Restar uno")).toBeDisabled()
      act(() => vi.advanceTimersByTime(5000))
      expect(notice).toBeEmptyDOMElement()
      click("Ya tienes 2 en tu carro. Ver carro")
      expect(dialog().getByText("Tu carro")).toBeVisible()
    } finally {
      vi.useRealTimers()
    }
  })
  it("compra ahora, vuelve al carro, suma una sugerencia y elimina", async () => {
    render(<Home />)
    click("Comprar ahora")
    expect(dialog().getByText("¿Dónde lo enviamos?")).toBeVisible()
    hit("Volver al carro")
    expect(readSession().bag).toEqual([line])
    await dialog().findByText("Puedes sumar")
    hit("Sumar al carro: Teclado compacto")
    expect(dialog().getByText("Te faltan $20 para el envío gratis.")).toBeVisible()
    expect(dialog().getAllByText("Con este, el envío es gratis")).toHaveLength(2)
    hit("Sumar al carro: Estuche de viaje")
    expect(dialog().getByText("Tu envío es gratis.")).toBeVisible()
    expect(dialog().queryByText("Puedes sumar")).toBeNull()
    hit("Eliminar del carro: Teclado compacto, Español")
    expect(readSession().bag.map((l) => l.id)).toEqual(["audio-pro", "organizador"])
  })
  it("lleva la foto al carro y la retira al terminar", () => {
    const trips: { onfinish?: () => void; oncancel?: () => void }[] = []
    const animate = vi.fn(() => trips[trips.push({}) - 1])
    Object.assign(HTMLElement.prototype, { animate })
    try {
      render(<Home />)
      click("Agregar al carro: Mouse inalámbrico")
      click("Agregar al carro: Teclado compacto")
      expect(document.querySelectorAll(".ghost-photo")).toHaveLength(2)
      trips[0].onfinish!()
      trips[1].oncancel!()
      expect(document.querySelector(".ghost-photo")).toBeNull()
      expect(animate).toHaveBeenCalledTimes(3)
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, "animate")
    }
  })
  it("informa el límite por variante", () => {
    localStorage.setItem(
      "premium-max.v1",
      JSON.stringify({ bag: [{ ...line, quantity: MAX }], likes: [] }),
    )
    render(<Home />)
    expect(btn("Agregar al carro")).toBeDisabled()
    expect(btn("Comprar ahora")).toBeDisabled()
    expect(btn("Sumar uno: Audífonos inalámbricos")).toBeDisabled()
    expect(screen.getByRole("alert")).toHaveTextContent("límite")
    click("Negro")
    expect(btn("Agregar al carro")).toBeEnabled()
  })
  it("tolera el bloqueo de almacenamiento local", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error()
    })
    render(<Home />)
    click("Agregar al carro: Mouse inalámbrico")
    expect(btn("Abrir carro, 1 producto")).toBeVisible()
  })
})
