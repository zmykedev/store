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
  supplies: [
    { product: "Luz", variant: "Azul", quantity: 2, url: "https://proveedor.example/1", cost: 2000 },
  ],
  purchases: [] as object[],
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
it("avisa cuántos pedidos nuevos hay y permite buscar más", async () => {
  const fetch = answers(
    [{ orders: [base], more: false, waiting: 2 }],
    [{ order: { ...base, status: "confirmed" } }],
    [{ orders: [base], more: false, waiting: 3 }],
  )
  render(<Orders />)
  expect(await screen.findByText("Tienes 2 pedidos nuevos por confirmar.")).toBeVisible()
  click("Confirmar pedido")
  expect(await screen.findByText("Tienes 1 pedido nuevo por confirmar.")).toBeVisible()
  click("Buscar pedidos nuevos")
  expect(await screen.findByText("Tienes 3 pedidos nuevos por confirmar.")).toBeVisible()
  expect(fetch).toHaveBeenCalledTimes(3)
})
it("muestra qué comprar, anota la compra y avisa el seguimiento", async () => {
  const paid = { ...base, status: "paid" }
  const bought = { supplierOrder: "8123", tracking: null, cost: 4000 }
  const tracked = { ...bought, tracking: "LP00123CL" }
  const fetch = answers(
    [{ orders: [paid], more: false, waiting: 0 }],
    [{ message: "Escribe el número de la compra en AliExpress." }, 422],
    [{ order: { ...paid, purchases: [bought] } }],
    [{ order: { ...paid, purchases: [tracked] } }],
    [{ order: { ...paid, status: "shipped", purchases: [tracked] } }],
    [{}, 401],
    [{ order: { ...paid, status: "shipped" } }],
  )
  const type = (label: RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } })
  render(<Orders />)
  const buy = await screen.findByRole("link", { name: "Abrir en AliExpress" })
  expect(buy).toHaveAttribute("href", "https://proveedor.example/1")
  expect(screen.getByText(/\$4\.000/)).toBeVisible()
  click("Anotar la compra")
  click("Guardar compra")
  expect(await screen.findByText(/^Escribe el número/)).toBeVisible()
  type(/^Número de la compra/, "8123")
  type(/^Lo que pagaste/, "$4.000")
  click("Guardar compra")
  expect(await screen.findByText(/Todavía sin código/)).toBeVisible()
  expect(fetch).toHaveBeenLastCalledWith(
    "/api/admin/orders/1002/purchases",
    expect.objectContaining({ body: '{"supplierOrder":"8123","tracking":"","cost":4000}' }),
  )
  click("Agregar seguimiento")
  expect(screen.getByLabelText(/^Número de la compra/)).toHaveAttribute("readonly")
  type(/^Código de seguimiento/, "LP00123CL")
  click("Guardar compra")
  expect(await screen.findByText(/Seguimiento: LP00123CL/)).toBeVisible()
  click("Marcar como despachado")
  const tell = await screen.findByRole("link", { name: "Avisar que va en camino" })
  expect(decodeURIComponent(tell.getAttribute("href")!)).toContain(
    "Tu pedido 1002 va en camino. Código de seguimiento: LP00123CL.",
  )
  click("Quitar compra")
  click("No, volver")
  click("Quitar compra")
  click("Sí, quitar")
  expect(await screen.findByText(/Tu sesión terminó/)).toBeVisible()
  click("Sí, quitar")
  await waitFor(() => expect(screen.queryByText(/LP00123CL/)).toBeNull())
  expect(fetch).toHaveBeenLastCalledWith(
    "/api/admin/orders/1002/purchases",
    expect.objectContaining({ method: "DELETE", body: '{"supplierOrder":"8123"}' }),
  )
})
it("avisa si un producto no tiene enlace del proveedor", async () => {
  const supplies = [{ ...base.supplies[0], url: null, cost: null }]
  answers([{ orders: [{ ...base, status: "paid", supplies }], more: false, waiting: 0 }])
  render(<Orders />)
  expect(await screen.findByText(/No tiene enlace del proveedor/)).toBeVisible()
})
