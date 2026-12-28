import { expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import AdminPage from "@/app/admin/page"
/** Responde cada petición, en orden, con un código y datos opcionales; 0 simula una caída de la red. */
function answers(...list: [number, unknown?][]) {
  const calls: [string, RequestInit?][] = []
  const mock = vi.fn(async (_url: string, _init?: RequestInit) => {
    if (_url === "/api/admin/catalog") return Response.json({ categories: [], products: [] })
    calls.push([_url, _init])
    const [status, data = {}] = list.shift()!
    if (!status) throw new TypeError("sin conexión")
    return Response.json(data, { status })
  })
  // Los pedidos y los datos de la tienda se prueban aparte: aquí no cuentan como petición.
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) =>
    url.startsWith("/api/admin/orders")
      ? Response.json({ orders: [], more: false })
      : url === "/api/admin/settings"
        ? Response.json({}, { status: 500 })
        : mock(url, init),
  )
  return calls
}
const totals = { products: 3, orders: 7 }
const fill = (mail: string, password: string) => {
  fireEvent.change(screen.getByLabelText("Correo"), { target: { value: mail } })
  fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: password } })
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }))
}
it("entra, muestra los totales y cierra la sesión", async () => {
  const mock = answers([401], [200], [200, totals], [500], [0], [200])
  render(<AdminPage />)
  await screen.findByLabelText("Correo")
  fill("yo@tienda.cl", "una-clave-larga")
  expect(await screen.findByText("Todavía no hay productos.")).toBeVisible()
  expect(screen.getByText("7")).toBeVisible()
  expect(mock[1][0]).toBe("/api/admin/login")
  expect(JSON.parse(String(mock[1][1]?.body))).toEqual({
    email: "yo@tienda.cl",
    password: "una-clave-larga",
  })
  const leave = screen.getByRole("button", { name: "Cerrar sesión" })
  fireEvent.click(leave)
  expect(await screen.findByText(/No pudimos cerrar la sesión/)).toBeVisible()
  fireEvent.click(leave)
  await vi.waitFor(() => expect(mock).toHaveLength(5))
  fireEvent.click(leave)
  expect(await screen.findByLabelText("Correo")).toBeVisible()
})
it("explica por qué no se pudo entrar", async () => {
  const mock = answers([401], [401], [429], [503, { reason: "tablas" }], [0])
  render(<AdminPage />)
  await screen.findByLabelText("Correo")
  fill("", "")
  expect(screen.getByRole("alert")).toHaveTextContent("Escribe tu correo")
  expect(mock).toHaveLength(1)
  fill("yo@tienda.cl", "mala")
  expect(await screen.findByText("El correo o la contraseña no coinciden.")).toBeVisible()
  fill("yo@tienda.cl", "otra")
  expect(await screen.findByText(/demasiados intentos/)).toBeVisible()
  fill("yo@tienda.cl", "buena")
  expect(await screen.findByText(/npm run migrate/)).toBeVisible()
  fill("yo@tienda.cl", "buena")
  expect(await screen.findByText(/No pudimos iniciar la sesión/)).toBeVisible()
})
it.each([
  [404, {}, /desde Render/],
  [503, { reason: "base" }, /DATABASE_URL/],
  [503, { reason: "acceso" }, /ADMIN_PASSWORD/],
  [503, { reason: "tablas" }, /npm run migrate/],
  [503, { reason: "conexion" }, /registro del servidor/],
  [503, {}, /No pudimos leer/],
])("explica qué falta conectar (%i %o)", async (status, data, text) => {
  answers([status, data])
  render(<AdminPage />)
  expect(await screen.findByText(text)).toBeVisible()
  expect(screen.queryByLabelText("Correo")).toBeNull()
})
it("permite reintentar si falla la lectura", async () => {
  const mock = answers([502], [0], [200, totals])
  render(<AdminPage />)
  const retry = () => fireEvent.click(screen.getByRole("button", { name: "Reintentar" }))
  await screen.findByText(/No pudimos leer/)
  retry()
  await vi.waitFor(() => expect(mock).toHaveLength(2))
  await screen.findByText(/No pudimos leer/)
  retry()
  expect(await screen.findByText("Pedidos guardados")).toBeVisible()
})
it("muestra y vuelve a ocultar la contraseña sin enviarla", async () => {
  const mock = answers([401])
  render(<AdminPage />)
  const input = await screen.findByLabelText("Contraseña")
  fireEvent.change(input, { target: { value: "una-clave-larga" } })
  expect(input).toHaveAttribute("type", "password")
  fireEvent.click(screen.getByRole("button", { name: "Mostrar contraseña" }))
  expect(input).toHaveAttribute("type", "text")
  expect(input).toHaveValue("una-clave-larga")
  fireEvent.click(screen.getByRole("button", { name: "Ocultar contraseña" }))
  expect(input).toHaveAttribute("type", "password")
  expect(mock).toHaveLength(1)
})
