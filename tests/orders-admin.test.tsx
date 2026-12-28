import { expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { Orders } from "@/components/orders"
const base = {
  number: 1002,
  status: "new",
  createdAt: "2027-01-04T15:00:00Z",
  name: "Ana Pérez",
  phone: "+56987654321",
  region: "Maule",
  comuna: "Talca",
  address: "Calle Uno 123",
  extra: "",
  delivery: "door",
  subtotal: 10000,
  shipping: 0,
  total: 10000,
  items: [{ product: "Luz", variant: "Azul", price: 5000, quantity: 2 }],
}
/** Responde en orden; la última respuesta se repite. */
const answers = (...list: [unknown, number?][]) =>
  vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
    const [data, status = 200] = list.length > 1 ? list.shift()! : list[0]
    return Response.json(data, { status })
  })
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }))
const card = (number: number) => within(screen.getByRole("article", { name: "Pedido " + number }))
it("confirma un pedido y ofrece enviar los datos para transferir", async () => {
  const order = { ...base, status: "confirmed", transfer: "Banco: Uno" }
  const fetch = answers([{ orders: [base], more: false }], [{ order }])
  render(<Orders />)
  await screen.findByText("Pedido 1002")
  expect(card(1002).getByText("Gratis")).toBeVisible()
  const write = card(1002).getByRole("link", { name: "Escribir por WhatsApp" })
  expect(write.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/56987654321\?text=Hola/)
  click("Confirmar pedido")
  const link = await screen.findByRole("link", { name: "Enviar datos para transferir" })
  expect(decodeURIComponent(link.getAttribute("href")!)).toContain("Banco: Uno")
  expect(fetch).toHaveBeenLastCalledWith(
    "/api/admin/orders/1002",
    expect.objectContaining({ method: "POST", body: '{"status":"confirmed"}' }),
  )
  expect(screen.getByRole("button", { name: "Marcar como pagado" })).toBeVisible()
})
it("pide confirmar antes de cancelar", async () => {
  const fetch = answers(
    [{ orders: [{ ...base, status: "confirmed" }], more: false }],
    [{ order: { ...base, status: "cancelled" } }],
  )
  render(<Orders />)
  await screen.findByText("Pedido 1002")
  expect(screen.getByText(/Guarda los datos de tu cuenta/)).toBeVisible()
  click("Cancelar pedido")
  click("No, volver")
  expect(fetch).toHaveBeenCalledTimes(1)
  click("Cancelar pedido")
  click("Sí, cancelar")
  await waitFor(() => expect(card(1002).getByText("Cancelado")).toBeVisible())
  expect(card(1002).queryByRole("button")).toBeNull()
})
it("explica por qué no cambió el estado", async () => {
  answers(
    [{ orders: [base], more: false }],
    [{ order: base, reason: "stock" }, 409],
    [{}, 401],
    [{}, 502],
    [{ order: { ...base, status: "paid" }, reason: "estado" }, 409],
  )
  render(<Orders />)
  await screen.findByText("Pedido 1002")
  for (const text of [
    /No hay stock suficiente/,
    /Tu sesión terminó/,
    /No pudimos cambiar/,
    /ya había cambiado/,
  ]) {
    click("Confirmar pedido")
    expect(await screen.findByText(text)).toBeVisible()
  }
  expect(card(1002).getByText("Pagado")).toBeVisible()
})
it("filtra, trae los anteriores y se recupera de un error", async () => {
  const fetch = answers(
    [{}, 502],
    [{ orders: [base], more: true }],
    [{ orders: [{ ...base, number: 1001 }], more: false }],
    [{ orders: [], more: false }],
  )
  render(<Orders />)
  expect(await screen.findByText("No pudimos leer los pedidos.")).toBeVisible()
  click("Reintentar")
  await screen.findByText("Pedido 1002")
  click("Ver pedidos anteriores")
  await screen.findByText("Pedido 1001")
  expect(fetch).toHaveBeenLastCalledWith("/api/admin/orders?status=&before=1002", expect.anything())
  fireEvent.change(screen.getByLabelText("Estado"), { target: { value: "paid" } })
  expect(await screen.findByText("No hay pedidos en este estado.")).toBeVisible()
  expect(fetch).toHaveBeenLastCalledWith("/api/admin/orders?status=paid&before=0", expect.anything())
})
