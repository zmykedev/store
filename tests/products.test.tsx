import { beforeEach, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { Backup } from "@/components/backup"
import { ProductsAdmin } from "@/components/products"
const supplier = { url: "https://proveedor.example/1", cost: 9000, minDays: 15, maxDays: null }
const product = {
  id: "vaso",
  name: "Vaso",
  category: "hogar",
  description: "",
  details: "900 ml",
  visible: true,
  photos: ["f1", "f2"],
  variants: [
    { id: "v1", name: "Verde", price: 15990, stock: 0, supplier },
    { id: "v2", name: "Negro", price: 17990, stock: null, supplier: null },
  ],
}
let data: { categories: object[]; products: object[] }
let calls: { path: string; method: string; body: unknown }[]
let answer: () => Response
beforeEach(() => {
  data = { categories: [{ id: "hogar", name: "Hogar" }], products: [product] }
  calls = []
  answer = () => Response.json({ id: "vaso" })
  vi.mocked(fetch).mockImplementation(async (url, init) => {
    const path = String(url).replace("/api/admin/", "")
    if (path === "catalog") return Response.json(data)
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : init?.body
    calls.push({ path, method: init!.method!, body })
    return answer()
  })
})
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }))
const type = (label: string, value: string, index = 0) =>
  fireEvent.change(screen.getAllByLabelText(label)[index], { target: { value } })
const start = async () => {
  const expired = vi.fn()
  render(<ProductsAdmin expired={expired} />)
  await screen.findByText("Productos")
  return expired
}
it("lista los productos y edita uno sin tocar el stock que no cambió", async () => {
  await start()
  expect(screen.getByText("Visible, 1 variante agotada")).toBeVisible()
  click("Editar Vaso")
  type("Precio con IVA", "$ 16.990")
  type("Stock", "5", 1)
  type("Costo en pesos", "9.500")
  click("Guardar producto")
  expect(await screen.findByText("Producto guardado.")).toBeVisible()
  expect(calls).toEqual([
    {
      path: "products",
      method: "POST",
      body: {
        id: "vaso",
        name: "Vaso",
        category: "hogar",
        description: "",
        details: "900 ml",
        visible: true,
        variants: [
          { id: "v1", name: "Verde", price: 16990, supplier: { ...supplier, cost: 9500 } },
          { id: "v2", name: "Negro", price: 17990, stock: 5, supplier: null },
        ],
      },
    },
  ])
  click("Volver a la lista")
  expect(screen.getByRole("button", { name: "Crear producto" })).toBeVisible()
})
it("crea un producto oculto, muestra el error del servidor y conserva lo escrito", async () => {
  data.products = []
  await start()
  expect(screen.getByText("Todavía no hay productos.")).toBeVisible()
  click("Crear producto")
  expect(screen.getByLabelText("Mostrar en la tienda")).not.toBeChecked()
  expect(screen.queryByLabelText("Agregar fotos")).toBeNull()
  type("Nombre", "Vaso")
  type("Categoría", "hogar")
  type("Descripción", "Para el día.")
  type("Medidas y detalles", "900 ml")
  type("Nombre de la variante, como color o talla", "Única")
  type("Stock", "varios")
  click("Agregar variante")
  expect(screen.getAllByLabelText("Precio con IVA")).toHaveLength(2)
  fireEvent.click(screen.getAllByRole("button", { name: "Quitar esta variante" })[1])
  answer = () => Response.json({ error: 400, message: "Escribe el stock." }, { status: 400 })
  click("Guardar producto")
  expect(await screen.findByRole("alert")).toHaveTextContent("Escribe el stock.")
  expect(calls[0].body).toMatchObject({ visible: false, variants: [{ price: null, stock: "varios" }] })
  expect(screen.getByLabelText("Nombre")).toHaveValue("Vaso")
  type("Stock", "3")
  fireEvent.click(screen.getByLabelText("Mostrar en la tienda"))
  answer = () => {
    data.products = [product]
    return Response.json({ id: "vaso" })
  }
  click("Guardar producto")
  expect(await screen.findByLabelText("Agregar fotos")).toBeVisible()
  expect(screen.queryByRole("alert")).toBeNull()
  click("Volver a la lista")
})
it("ordena, borra y sube fotos reducidas", async () => {
  await start()
  click("Editar Vaso")
  click("Usar la foto 2 como principal")
  await waitFor(() => expect(calls).toHaveLength(1))
  click("Borrar la foto 1")
  await waitFor(() => expect(calls).toHaveLength(2))
  expect(calls.map((c) => c.method + " " + c.path)).toEqual(["POST photos/f2/first", "DELETE photos/f1"])

  const close = vi.fn()
  vi.stubGlobal("createImageBitmap", async () => ({ width: 4000, height: 3000, close }))
  const context = { fillRect: vi.fn(), drawImage: vi.fn() }
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never)
  // Como Safari: pide WebP y recibe PNG.
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done, kind) =>
    done(new Blob(["x"], { type: kind === "image/webp" ? "image/png" : kind })),
  )
  const input = screen.getByLabelText("Agregar fotos")
  fireEvent.change(input, { target: { files: [new File(["a"], "a.jpg"), new File(["b"], "b.jpg")] } })
  await waitFor(() => expect(calls).toHaveLength(4))
  expect(calls[3].path).toBe("photos?product=vaso")
  expect((calls[3].body as Blob).type).toBe("image/jpeg")
  expect(context.fillRect).toHaveBeenCalledWith(0, 0, 1400, 1050)
  expect(close).toHaveBeenCalledTimes(2)

  vi.stubGlobal("createImageBitmap", async () => {
    throw new Error()
  })
  await waitFor(() => expect(input).toBeEnabled())
  fireEvent.change(input, { target: { files: [new File(["a"], "nota.txt")] } })
  expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos leer la foto nota.txt")
  expect(calls).toHaveLength(4)
})
it("crea y renombra categorías", async () => {
  await start()
  type("Categoría nueva", "Virales")
  click("Crear")
  await waitFor(() => expect(screen.getByLabelText("Categoría nueva")).toHaveValue(""))
  type("Nombre de Hogar", "Casa")
  click("Guardar Hogar")
  await waitFor(() => expect(calls).toHaveLength(2))
  expect(calls.map((c) => c.body)).toEqual([{ name: "Virales" }, { id: "hogar", name: "Casa" }])
})
it("vuelve al ingreso si la sesión venció y permite reintentar si no hay conexión", async () => {
  vi.mocked(fetch).mockRejectedValueOnce(new Error("sin conexión"))
  const expired = vi.fn()
  const view = render(<ProductsAdmin expired={expired} />)
  expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos leer los productos")
  click("Reintentar")
  await screen.findByText("Vaso")
  expect(expired).not.toHaveBeenCalled()
  answer = () => Response.json({ error: 401 }, { status: 401 })
  within(view.container).getByRole("button", { name: "Editar Vaso" }).click()
  await screen.findByText("Medidas y detalles")
  click("Guardar producto")
  await waitFor(() => expect(expired).toHaveBeenCalled())
})

const pick = (label: string, file: File) =>
  fireEvent.change(screen.getByLabelText(label), { target: { files: [file] } })
const fileOf = (value: unknown) => new File([JSON.stringify(value)], "carga.json")
it("carga ocultos los productos de un archivo, sin repetir los que ya están", async () => {
  await start()
  const label = "Cargar productos desde un archivo"
  pick(label, fileOf([{ nombre: "x" }]))
  expect(await screen.findByRole("alert")).toHaveTextContent("no tiene productos")
  const variants = [{ name: "Negro", price: 39990, stock: null, supplier }]
  const bag = { name: "Mochila", category: "Viaje", visible: true, variants, photos: ["YQ==", "Yg=="] }
  const old = { ...bag, name: "VASO", photos: ["YQ==", "Yg==", "Yw=="] }
  await waitFor(() => expect(screen.getByLabelText(label)).toBeEnabled())
  pick(label, fileOf([bag, { ...bag, name: "Bolso", photos: [] }, old]))
  expect(await screen.findByText(/Listo: 2 productos nuevos, ocultos/)).toBeVisible()
  expect(calls.map((c) => c.path)).toEqual([
    "categories",
    "products",
    "photos?product=vaso",
    "photos?product=vaso",
    "products",
    "photos?product=vaso",
  ])
  expect(calls[1].body).toEqual({ name: "Mochila", category: "vaso", visible: false, variants })
  expect((calls[2].body as Blob).size).toBe(1)
  answer = () => Response.json({ error: 400, message: "Falta el precio." }, { status: 400 })
  pick(label, fileOf([bag]))
  expect(await screen.findByRole("alert")).toHaveTextContent(/“Mochila”. Falta el precio. Puedes elegir/)
})
it("muestra u oculta un producto desde la lista sin tocar su stock", async () => {
  await start()
  click("Ocultar Vaso")
  await waitFor(() => expect(calls).toHaveLength(1))
  expect(calls[0].body).toMatchObject({
    id: "vaso",
    visible: false,
    variants: [{ id: "v1" }, { id: "v2" }],
  })
  expect(JSON.stringify(calls[0].body)).not.toMatch(/stock|photos/)
})
it("descarga la copia de seguridad con todas las fotos", async () => {
  const urls: Blob[] = []
  Object.assign(URL, {
    createObjectURL: (blob: Blob) => "blob:" + urls.push(blob),
    revokeObjectURL: vi.fn(),
  })
  const save = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {})
  const pages: Record<string, unknown> = {
    "/api/admin/backup": { tables: {} },
    "/api/admin/backup/photos": [{ id: "a" }, { id: "b" }],
    "/api/admin/backup/photos?after=b": [],
  }
  vi.mocked(fetch).mockImplementation(async (url) => Response.json(pages[String(url)]))
  render(<Backup />)
  click("Descargar copia")
  expect(await screen.findByText("Copia descargada.")).toBeVisible()
  expect(save).toHaveBeenCalledOnce()
  expect(urls[0].size).toBe('{"tables":{}}\n[{"id":"a"},{"id":"b"}]\n'.length)
  vi.mocked(fetch).mockRejectedValue(new Error("sin conexión"))
  click("Descargar copia")
  expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos preparar la copia")
})
