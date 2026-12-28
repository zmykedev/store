import { describe, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import Home from "@/app/page"
import { show } from "./show"
import { demo } from "./demo"
import Pack, { metadata } from "@/app/pack-3-zapatillas-de-agua-unisex/page"
import {
  FOOT,
  PACK_ID,
  PACK_PAGE,
  PACK_PRICE,
  PAIRS,
  SINGLE_PRICE,
  packSize,
  packSizes,
  recommend,
  singleSize,
} from "@/lib/pack"
import {
  MAX,
  addLines,
  byId,
  delivery,
  readSession,
  setCatalog,
  suggest,
  total,
  validBag,
  validLine,
} from "@/lib/store"

const KEY = "premium-max.v1"
const store = (bag: unknown) => localStorage.setItem(KEY, JSON.stringify({ bag, likes: [] }))
const btn = (name: string | RegExp) => screen.getByRole("button", { name })
const click = (name: string | RegExp) => fireEvent.click(btn(name))
const pair = (n: number) => within(screen.getByRole("group", { name: "Talla par " + n }))
const pick = (n: number, size: string) => fireEvent.click(pair(n).getByRole("button", { name: size }))
const pickAll = (...sizes: string[]) => sizes.forEach((size, i) => pick(i + 1, size))
const dialog = () => within(screen.getByRole("dialog"))
const line = (sizes: string[], quantity = 1) => ({ id: PACK_ID, size: packSize(sizes), quantity })
const small = ["36-37", "36-37", "38-39"]
const large = ["40-41", "42-43", "44-45"]

describe("Reglas del pack", () => {
  it.each([
    [22, "36-37"],
    [23.6, "36-37"],
    [23.7, "38-39"],
    [24.8, "38-39"],
    [24.9, "40-41"],
    [26.1, "40-41"],
    [26.2, "42-43"],
    [27.3, "42-43"],
    [27.4, "44-45"],
    [28.4, "44-45"],
  ])("para un pie de %s cm recomienda %s", (cm, size) => expect(recommend(cm)).toBe(size))
  it("acepta solo packs con tres tallas que existen", () => {
    expect(packSizes).toHaveLength(35)
    expect(new Set(packSizes).size).toBe(35)
    expect(validLine(line(small))).toBe(true)
    expect(validLine({ ...line(small), size: "36-37" })).toBe(false)
    expect(validLine(line(["36-37", "36-37", "46-47"]))).toBe(false)
  })
  it("separa packs con tallas distintas y junta los iguales, aunque cambie el orden", () => {
    const bag = addLines(addLines([], [line(small)]), [line(large), line([...small].reverse())])
    expect(bag).toEqual([line(small, 2), line(large)])
    expect(validBag(bag)).toBe(true)
  })
  it("cobra el envío hasta llegar a $80.000", () => {
    expect(delivery([line(small)])).toBe(3990)
    expect(total([line(small)])).toBe(38980)
    expect(total([line(small), line(large)])).toBe(73970)
    expect(total([line(small, 2), line(large)])).toBe(104970)
  })
  it("no sugiere sumarlo directo, porque hay que elegir tallas", () => {
    const bag = [{ id: "audio-pro", size: "Grafito", quantity: 1 }]
    expect(suggest(bag).map((s) => s.product.id)).not.toContain(PACK_ID)
  })
})
describe("Landing del pack", () => {
  it("tiene su título y descripción para buscadores", () => {
    expect(metadata.title).toBe("Zapatillas de Agua Unisex para Playa y Piscina, 1 par o pack de 3")
    expect(metadata.description).toContain("pack de 3")
  })
  it.each(["Comprar ahora", "Agregar al carro"])(
    "«%s» avisa en cada par sin talla y no agrega",
    async (name) => {
      await show(<Pack />)
      pick(2, "40-41")
      click(name)
      expect(screen.getAllByText("Falta elegir esta talla")).toHaveLength(2)
      expect(pair(1).getByRole("button", { name: "36-37" })).toHaveFocus()
      expect(screen.queryByRole("dialog")).toBeNull()
      expect(readSession().bag).toEqual([])
      pick(1, "36-37")
      expect(screen.getAllByText("Falta elegir esta talla")).toHaveLength(1)
      expect(screen.getByText("Pie de hasta 23,6 cm")).toBeVisible()
    },
  )
  it("agrega dos packs distintos y los muestra por separado en el carro", async () => {
    await show(<Pack />)
    pickAll(...small)
    click("Agregar al carro")
    expect(screen.queryByRole("dialog")).toBeNull()
    pickAll(...large)
    click("Comprar ahora")
    expect(readSession().bag).toEqual([line(small), line(large)])
    expect(dialog().getByText("3 pares, tallas 36-37, 36-37 y 38-39")).toBeVisible()
    expect(dialog().getByText("3 pares, tallas 40-41, 42-43 y 44-45")).toBeVisible()
    expect(dialog().getByText("$73.970")).toBeVisible()
    fireEvent.click(dialog().getByRole("button", { name: /^Agregar uno: .*tallas 40-41/ }))
    expect(dialog().getByText("Tu envío es gratis.")).toBeVisible()
    fireEvent.click(dialog().getByRole("button", { name: /^Eliminar del carro: .*tallas 36-37/ }))
    expect(readSession().bag).toEqual([line(large, 2)])
    fireEvent.click(dialog().getByRole("button", { name: /^Eliminar del carro/ }))
    expect(dialog().getByRole("link", { name: "Ver productos" })).toHaveAttribute("href", "/#productos")
  })
  it("vende 1 par con una sola talla, más caro por par que el pack", async () => {
    expect(SINGLE_PRICE * PAIRS).toBeGreaterThan(PACK_PRICE)
    await show(<Pack />)
    click(/^1 par/)
    expect(screen.queryByRole("group", { name: "Talla par 2" })).toBeNull()
    click("Comprar ahora")
    expect(screen.getAllByText("Falta elegir esta talla")).toHaveLength(1)
    click("Mi par")
    click("Comprar ahora")
    expect(readSession().bag).toEqual([{ id: PACK_ID, size: singleSize("40-41"), quantity: 1 }])
    expect(dialog().getByText("1 par, talla 40-41")).toBeVisible()
    expect(dialog().getByText("$18.980")).toBeVisible()
  })
  it("conserva las tallas al cambiar entre 1 par y el pack", async () => {
    await show(<Pack />)
    pickAll(...small)
    click(/^1 par/)
    click(/^Pack de 3 pares/)
    click("Agregar al carro")
    expect(readSession().bag).toEqual([line(small)])
  })
  it("recomienda la talla y la aplica al par elegido", async () => {
    await show(<Pack />)
    const slider = screen.getByRole("slider", { name: "Largo de tu pie" })
    expect(slider).toHaveAttribute("max", String(FOOT.max))
    expect(screen.getByText("Tu talla es 40-41")).toBeVisible()
    fireEvent.change(slider, { target: { value: "27.4" } })
    expect(slider).toHaveAttribute("aria-valuetext", "27,4 cm")
    expect(screen.getByText("Tu talla es 44-45")).toBeVisible()
    click("Par 3")
    expect(btn("Par 3")).toHaveAttribute("aria-pressed", "true")
    expect(pair(3).getByRole("button", { name: "44-45" })).toHaveAttribute("aria-pressed", "true")
    expect(pair(1).getByRole("button", { name: "44-45" })).toHaveAttribute("aria-pressed", "false")
  })
  it("avisa cuando ese pack ya llegó al límite", async () => {
    store([line(small, MAX)])
    await show(<Pack />)
    pickAll(...small)
    click("Agregar al carro")
    expect(screen.getByRole("alert")).toHaveTextContent("límite")
    expect(readSession().bag).toEqual([line(small, MAX)])
    pick(1, "44-45")
    expect(screen.queryByRole("alert")).toBeNull()
  })
  it("conserva un carro guardado antes de que existiera el pack", async () => {
    const old = { id: "termo", size: "900 ml", quantity: 2 }
    store([old])
    await show(<Pack />)
    expect(btn("Abrir carro, 2 productos")).toBeVisible()
    pickAll(...small)
    click("Agregar al carro")
    expect(readSession().bag).toEqual([old, line(small)])
  })
  it("usa los precios y el stock de la base", async () => {
    const shoes = demo.at(-1)!
    const variants = shoes.variants.map((v) => ({
      ...v,
      price: v.name.startsWith("1 par") ? 16990 : 39990,
      stock: v.name === singleSize("36-37") || v.name === packSize(small) ? 0 : null,
    }))
    vi.mocked(fetch).mockImplementation(async () => Response.json([{ ...shoes, variants }]))
    await show(<Pack />)
    expect(btn(/^Pack de 3 pares/)).toHaveTextContent("$39.990Ahorras $10.980")
    pickAll(...small)
    click("Agregar al carro")
    expect(screen.getByRole("alert")).toHaveTextContent("Esas tallas están agotadas")
    click(/^1 par/)
    expect(btn("36-37")).toBeDisabled()
    click("38-39")
    click("Agregar al carro")
    expect(btn("Abrir carro, 1 producto")).toHaveTextContent("$16.990")
  })
  it("no se puede comprar si el producto está oculto o no hay conexión", async () => {
    setCatalog([])
    vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 503 }))
    await show(<Pack />)
    expect(screen.getByRole("alert")).toHaveTextContent("No pudimos conectar")
    expect(btn("Comprar ahora")).toBeDisabled()
    vi.mocked(fetch).mockResolvedValueOnce(Response.json([]))
    click("Reintentar")
    expect(await screen.findByText(/no está disponible/)).toBeVisible()
    expect(btn("Agregar al carro")).toBeDisabled()
  })
  it("relee el carro si cambió en otra pestaña o al volver atrás", async () => {
    await show(<Pack />)
    store([line(small)])
    act(() => void window.dispatchEvent(new Event("storage")))
    await waitFor(() => expect(btn("Abrir carro, 1 producto")).toBeVisible())
    store([line(small, 3)])
    act(() => void window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true })))
    await waitFor(() => expect(btn("Abrir carro, 3 productos")).toBeVisible())
  })
})
it("la tienda lleva a la landing en vez de agregar directo", async () => {
  await show(<Home />)
  fireEvent.click(screen.getByRole("link", { name: /Verano\s*1 producto/ }))
  const card = within(screen.getByRole("article"))
  const name = "Zapatillas de Agua Unisex"
  expect(card.getByRole("link", { name: "Elegir tallas: " + name })).toHaveAttribute("href", PACK_PAGE)
  expect(card.getByRole("link", { name: "Ver " + name })).toHaveAttribute("href", PACK_PAGE)
  expect(card.getByText("Desde $14.990")).toBeVisible()
  expect(card.queryByRole("button", { name: /Agregar al carro/ })).toBeNull()
  expect(screen.queryByRole("button", { name: "Ver " + name })).toBeNull()
})
