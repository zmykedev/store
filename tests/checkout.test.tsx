import { beforeEach, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import Home from "@/app/page"
import { readSession } from "@/lib/store"
import { noTerms, type Terms } from "@/lib/terms"
import { demo, demoTerms as terms } from "./demo"
const line = { id: "audio-pro", size: "Grafito", quantity: 1 }
const placed = {
  number: 1001,
  items: [{ product: "Audífonos inalámbricos", variant: "Grafito", price: 34990, quantity: 1 }],
  subtotal: 34990,
  shipping: 9990,
  total: 44980,
  text: "Pedido 1001",
  transfer: null as string | null,
  whatsapp: "https://wa.me/56911112222?text=Pedido%201001",
}
type Answer = [unknown, number?]
/** Responde las condiciones de la tienda y, en orden, cada intento de pedido. */
const server = (store: Terms, ...answers: (Answer | Error)[]) => {
  const sent: { request: string; total: number; customer: object; items: object[] }[] = []
  vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    if (url === "/api/tienda") return Response.json(store)
    if (url === "/api/catalog") return Response.json(demo)
    if (url !== "/api/orders") return new Response("", { status: 404 })
    sent.push(JSON.parse(String(init!.body)))
    const answer = answers.shift()!
    if (answer instanceof Error) throw answer
    return Response.json(answer[0], { status: answer[1] ?? 200 })
  })
  return sent
}
const dialog = () => within(screen.getByRole("dialog"))
const hit = (name: string) => fireEvent.click(dialog().getByRole("button", { name }))
const set = (label: string, value: string) =>
  fireEvent.change(dialog().getByLabelText(label), { target: { value } })
const fill = () => {
  set("Nombre y apellido", "Ana Pérez")
  set("Celular con WhatsApp", "+56 9 8765 4321")
  set("Región", "Aysén")
  set("Comuna", "Coyhaique")
  set("Calle y número", "Calle Uno 123")
}
const start = async () => {
  render(<Home />)
  await act(async () => {})
  fireEvent.click(await screen.findByRole("button", { name: "Abrir carro, 1 producto" }))
  hit("Continuar con la compra")
}
beforeEach(() => {
  localStorage.setItem("premium-max.v1", JSON.stringify({ bag: [line], likes: [] }))
})

it("compra como invitado: datos, pedido guardado y WhatsApp", async () => {
  const sent = server(terms, [placed])
  await start()
  expect(dialog().getByText("Entrega")).toHaveAttribute("aria-current", "step")
  expect(dialog().getByText("$38.980")).toBeVisible()
  fill()
  expect(dialog().getByText("$44.980")).toBeVisible()
  fireEvent.click(dialog().getByLabelText("En conserjería"))
  hit("Hacer el pedido")
  const link = await screen.findByRole("link", { name: "Enviar por WhatsApp" })
  expect(link).toHaveAttribute("href", placed.whatsapp)
  expect(sent).toMatchObject([
    { items: [line], total: 44980, customer: { comuna: "Coyhaique", delivery: "concierge" } },
  ])
  expect(dialog().getByText("1001")).toBeVisible()
  expect(dialog().getByText(/Calle Uno 123, Coyhaique, Aysén/)).toBeVisible()
  expect(readSession().bag).toEqual([])
  expect(JSON.stringify({ ...localStorage })).not.toContain("Ana")
  const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error())
  vi.stubGlobal("navigator", { clipboard: { writeText } })
  hit("Copiar el detalle")
  expect(await screen.findByText("Detalle copiado.")).toBeVisible()
  expect(writeText).toHaveBeenCalledWith(placed.text)
  hit("Copiar el detalle")
  expect(await screen.findByText(/No pudimos copiarlo/)).toBeVisible()
  hit("Seguir comprando")
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
})
it("muestra y copia los datos para transferir al terminar el pedido", async () => {
  const transfer = "Banco: Uno\nNúmero de cuenta: 12345"
  server(terms, [{ ...placed, transfer }])
  await start()
  fill()
  hit("Hacer el pedido")
  expect(await screen.findByText(/Número de cuenta: 12345/)).toBeVisible()
  expect(dialog().getByText("Datos para transferir $44.980")).toBeVisible()
  expect(JSON.stringify({ ...localStorage })).not.toContain("12345")
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal("navigator", { clipboard: { writeText } })
  hit("Copiar los datos para transferir")
  expect(await screen.findByText("Datos para transferir copiados.")).toBeVisible()
  expect(writeText).toHaveBeenCalledWith(transfer)
})
it("dice qué dato falta o está mal, y lleva al primero", async () => {
  const sent = server(terms)
  await start()
  hit("Hacer el pedido")
  expect(
    dialog()
      .getAllByRole("alert")
      .map((e) => e.textContent),
  ).toEqual([
    "Escribe tu nombre y apellido.",
    "Escribe un celular de 9 dígitos, como 9 1234 5678.",
    "Elige tu región.",
    "Escribe tu calle y número.",
  ])
  expect(dialog().getByLabelText("Nombre y apellido")).toHaveFocus()
  expect(dialog().getByLabelText("Comuna")).toBeDisabled()
  fill()
  expect(dialog().queryAllByRole("alert")).toEqual([])
  set("Región", "Maule")
  hit("Hacer el pedido")
  expect(dialog().getByText("Elige tu comuna.")).toBeVisible()
  expect(sent).toEqual([])
})
it("reintenta con la misma clave, y con otra si cambia el pedido", async () => {
  const sent = server(terms, new Error("sin red"), [{}, 502], [{}, 429], [placed])
  await start()
  fill()
  hit("Hacer el pedido")
  expect(await screen.findByText(/No pudimos guardar tu pedido/)).toBeVisible()
  hit("Hacer el pedido")
  await waitFor(() => expect(sent).toHaveLength(2))
  await dialog().findByRole("button", { name: "Hacer el pedido" })
  set("Calle y número", "Calle Dos 5")
  hit("Hacer el pedido")
  expect(await screen.findByText(/Hiciste varios pedidos seguidos/)).toBeVisible()
  expect(sent[1].request).toBe(sent[0].request)
  expect(sent[2].request).not.toBe(sent[0].request)
  hit("Hacer el pedido")
  expect(await screen.findByText("Pedido guardado")).toBeVisible()
})
it("muestra el total nuevo antes de volver a pedir", async () => {
  const amounts = { reason: "total", subtotal: 40000, shipping: 9990, total: 49990 }
  const sent = server(terms, [amounts, 409], [placed])
  await start()
  fill()
  hit("Hacer el pedido")
  expect(await screen.findByText(/El total ahora es \$49.990/)).toBeVisible()
  hit("Hacer el pedido")
  await screen.findByText("Pedido guardado")
  expect(sent.map((s) => s.total)).toEqual([44980, 49990])
})
it("nombra lo que se agotó y deja volver al carro", async () => {
  server(terms, [{ reason: "productos", items: [line] }, 409])
  await start()
  fill()
  hit("Hacer el pedido")
  expect(await screen.findByText(/Audífonos inalámbricos, Grafito/)).toBeVisible()
  hit("Volver al carro")
  expect(readSession().bag).toEqual([line])
  expect(dialog().getByText("Te faltan $45.010 para el envío gratis.")).toBeVisible()
})
it("no pide datos si la tienda todavía no recibe pedidos", async () => {
  server(noTerms)
  await start()
  expect(dialog().getByText(/Todavía no estamos recibiendo pedidos/)).toBeVisible()
  expect(dialog().queryByRole("button", { name: "Hacer el pedido" })).toBeNull()
  expect(readSession().bag).toEqual([line])
})
