import { expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import Home from "@/app/page"
import Pack from "@/app/pack-3-zapatillas-de-agua-unisex/page"
import PoliciesPage from "@/app/politicas/page"
import { StoreSettings } from "@/components/admin-settings"
import { noTerms, type Terms } from "@/lib/terms"
import { demo } from "./demo"
// Datos inventados para las pruebas.
const terms: Terms = {
  seller: {
    name: "Tienda de Prueba SpA",
    rut: "11.111.111-1",
    address: "Calle Falsa 123, Santiago",
    email: "hola@tienda.example",
    representative: "Ana Pérez",
  },
  whatsapp: "56912345678",
  shipping: { price: 4000, freeFrom: 50000, regions: { Magallanes: 9000 }, minDays: 5, maxDays: 15 },
  returns: { paidBy: "customer" },
}
const network = (data: unknown, status = 200) => {
  const mock = vi.fn(async (url: string, _init?: RequestInit) =>
    url === "/api/catalog" ? Response.json(demo) : Response.json(data, { status }),
  )
  vi.stubGlobal("fetch", mock)
  return mock
}
const section = (id: string) => within(document.getElementById(id)!)

it("sin condiciones guardadas, las políticas no prometen costos, plazos ni contacto", async () => {
  network(noTerms)
  render(<PoliciesPage />)
  expect(await screen.findByText(/Publicaremos el costo y el plazo/)).toBeVisible()
  for (const text of [/quién paga el envío/, /datos del vendedor antes/, /Publicaremos el contacto/])
    expect(screen.getByText(text)).toBeVisible()
  expect(document.body).not.toHaveTextContent("$")
  expect(screen.queryByRole("link", { name: /WhatsApp/ })).toBeNull()
})
it("publica las políticas con los datos guardados", async () => {
  window.history.replaceState(null, "", "/politicas/#privacidad")
  network(terms)
  render(<PoliciesPage />)
  expect(await screen.findByText("Magallanes: $9.000")).toBeVisible()
  expect(section("despacho").getByText(/5 a 15 días hábiles/)).toBeVisible()
  expect(section("devoluciones").getByText(/lo pagas tú, salvo/)).toBeVisible()
  expect(section("devoluciones").getByText(/hasta 10 días/)).toBeVisible()
  expect(section("garantia").getByText(/6 meses/)).toBeVisible()
  expect(section("vendedor").getByText("RUT: 11.111.111-1")).toBeVisible()
  expect(section("vendedor").getByText(/Representante legal: Ana Pérez/)).toBeVisible()
  expect(section("vendedor").getByRole("link", { name: "+56 9 1234 5678" })).toBeVisible()
  expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalled()
})
it("una tienda sin excepciones por región cobra lo mismo a todo Chile", async () => {
  network({
    ...terms,
    seller: { ...terms.seller, representative: "" },
    whatsapp: null,
    returns: { paidBy: "store" },
    shipping: { ...terms.shipping, regions: {}, freeFrom: null },
  })
  render(<PoliciesPage />)
  expect(await screen.findByText(/El despacho a todo Chile cuesta \$4.000/)).toBeVisible()
  expect(screen.queryByText(/Es gratis/)).toBeNull()
  expect(screen.getByText(/Nosotros pagamos el envío de la devolución/)).toBeVisible()
  expect(screen.queryByText(/Representante legal/)).toBeNull()
})
it("la tienda muestra el botón de WhatsApp con su horario y el envío de cada región", async () => {
  const mock = network(terms)
  render(<Home />)
  const button = await screen.findByRole("link", { name: /Escríbenos por WhatsApp/ })
  expect(button).toHaveAttribute("href", expect.stringContaining("https://wa.me/56912345678?text="))
  expect(button).toHaveTextContent("Lunes a viernes, 10:00 a 19:00")
  expect(mock.mock.calls.filter(([url]) => url === "/api/tienda")).toHaveLength(1)
  expect(screen.getByText("Elige tu región para ver el envío.")).toBeVisible()
  expect(await screen.findByText(/Envío a todo Chile: desde \$4.000/)).toBeVisible()
  fireEvent.change(section("envio").getByRole("combobox"), { target: { value: "Magallanes" } })
  expect(screen.getByText("El envío cuesta $9.000 a Magallanes.")).toBeVisible()
  expect(screen.getByText(/Envío a Magallanes: \$9.000/)).toBeVisible()
  expect(within(screen.getByRole("contentinfo")).getByText(/RUT 11.111.111-1/)).toBeVisible()
  expect(screen.getByRole("link", { name: "Políticas" })).toHaveAttribute("href", "/politicas/")
})
it("sin servidor, la tienda sigue abierta y no promete un envío", async () => {
  network({}, 404)
  render(<Home />)
  await waitFor(() => expect(fetch).toHaveBeenCalled())
  expect(screen.getByText("Envíos a todo Chile.")).toBeVisible()
  expect(screen.queryByRole("link", { name: /Escríbenos por WhatsApp/ })).toBeNull()
})
it("las zapatillas solo muestran un plazo cuando el dueño lo guarda", async () => {
  network(noTerms)
  const { unmount } = render(<Pack />)
  expect(document.body).not.toHaveTextContent(/\d+ y \d+ días hábiles/)
  unmount()
  const { forgetTerms } = await import("@/components/terms")
  forgetTerms()
  network(terms)
  render(<Pack />)
  expect(await screen.findByText("Llega en 5 a 15 días hábiles")).toBeVisible()
})

const empty = { ...noTerms, bank: null }
const open = (name: string) => {
  const summary = screen.getByText(name, { selector: "summary" })
  const details = summary.closest("details")!
  details.open = true
  return { ...within(details), details }
}
it("propone un envío y solo lo guarda cuando el dueño lo confirma", async () => {
  const mock = network(empty)
  render(<StoreSettings />)
  await screen.findByText("Datos de la tienda")
  await screen.findByText("Envío", { selector: "summary" })
  const form = open("Envío")
  expect(form.getByText("Falta")).toBeVisible()
  expect(form.getByText(/son una propuesta/)).toBeVisible()
  expect(form.getByLabelText("Costo general, en pesos")).toHaveValue("3990")
  fireEvent.change(form.getByLabelText("Costo general, en pesos"), { target: { value: "$4.500" } })
  fireEvent.change(form.getByLabelText("Envío gratis desde, en pesos"), { target: { value: "" } })
  fireEvent.change(form.getByLabelText("Aysén"), { target: { value: "8000" } })
  const shipping = { price: 4500, freeFrom: null, minDays: 10, maxDays: 20, regions: { Aysén: 8000 } }
  mock.mockResolvedValueOnce(Response.json({ ...empty, shipping }))
  expect(mock).toHaveBeenCalledTimes(1)
  fireEvent.click(form.getByRole("button", { name: "Guardar" }))
  expect(await form.findByText("Guardado.")).toBeVisible()
  expect(JSON.parse(String(mock.mock.calls[1][1]?.body))).toEqual({
    section: "shipping",
    value: shipping,
  })
  expect(form.getByLabelText("Aysén")).toHaveValue("8000")
  expect(form.queryByText(/son una propuesta/)).toBeNull()
})
it("muestra los errores del servidor junto a cada campo", async () => {
  const mock = network({ ...empty, whatsapp: "56912345678" })
  render(<StoreSettings />)
  await screen.findByText("WhatsApp de la tienda", { selector: "summary" })
  const form = open("WhatsApp de la tienda")
  const input = form.getByLabelText("Número")
  expect(input).toHaveValue("+56 9 1234 5678")
  mock.mockResolvedValueOnce(
    Response.json({ errors: { number: "Escribe el número completo." } }, { status: 422 }),
  )
  fireEvent.click(form.getByRole("button", { name: "Guardar" }))
  expect(await form.findByText("Escribe el número completo.")).toBeVisible()
  expect(input).toBeInvalid()
  fireEvent.change(input, { target: { value: "912345678" } })
  expect(input).toBeValid()
  mock.mockRejectedValueOnce(new TypeError("sin conexión"))
  fireEvent.click(form.getByRole("button", { name: "Guardar" }))
  expect(await form.findByText(/No pudimos guardar/)).toBeVisible()
  mock.mockResolvedValueOnce(Response.json({}, { status: 502 }))
  fireEvent.click(form.getByRole("button", { name: "Guardar" }))
  await waitFor(() => expect(form.getByText(/No pudimos guardar/)).toBeVisible())
})
it("avisa si no puede leer los datos guardados", async () => {
  network({}, 401)
  render(<StoreSettings />)
  expect(await screen.findByText(/No pudimos leer los datos/)).toBeVisible()
})
