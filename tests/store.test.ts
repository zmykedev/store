import { it, expect, vi } from "vitest"
import {
  validLine,
  validBag,
  readSession,
  empty,
  selectProducts,
  products,
  money,
  subtotal,
  units,
  total,
  delivery,
  setQuantity,
  lineKey,
  MAX,
  addLines,
  addedTo,
  removeLines,
  suggest,
  canAdd,
  defaultLine,
  checkAccount,
  setCatalog,
  soldOut,
} from "@/lib/store"
import { demo } from "./demo"
const tee = { id: "audio-pro", size: "Grafito", quantity: 1 }
it("encuentra por categoría, tejido, color y texto sin tildes, y ordena por precio", () => {
  expect(selectProducts()).toEqual(products)
  expect(selectProducts("Hogar")).toHaveLength(2)
  expect(selectProducts("Todo", "Destacados", "lampara")[0].id).toBe("lampara")
  expect(selectProducts("Todo", "Destacados", "  SALVIA ").map((p) => p.id)).toEqual(["termo"])
  expect(selectProducts("Accesorios", "Destacados", "salvia")).toHaveLength(0)
  expect(selectProducts("Todo", "Menor precio")[0].id).toBe("organizador")
  expect(selectProducts("Todo", "Mayor precio")[0].id).toBe("teclado")
  expect(selectProducts()[0]).toBe(products[0])
})
it("agrega varias líneas sin superar el límite por variante", () => {
  const lines = products.slice(0, 2).map(defaultLine)
  const bag = addLines(addLines([], lines), [lines[0]])
  expect(bag.map((l) => l.quantity)).toEqual([2, 1])
  const full = [{ ...lines[0], quantity: MAX }]
  expect(canAdd(full, lines[0])).toBe(false)
  expect(canAdd(full, lines[1])).toBe(true)
})
it("agrega varias unidades hasta el límite y deshace solo lo que entró", () => {
  const five = { ...tee, quantity: 5 }
  const before = addLines([], [five])
  const after = addLines(before, [five])
  expect(after[0].quantity).toBe(MAX)
  const added = addedTo(before, after, [five])
  expect(added).toEqual([{ ...tee, quantity: 3 }])
  expect(removeLines(after, added)).toEqual(before)
  expect(removeLines(before, [{ ...tee, quantity: MAX }])).toEqual([])
  expect(addLines(after, [tee])).toBe(after)
})
it("sugiere productos para llegar al envío gratis", () => {
  const ids = (bag: Parameters<typeof suggest>[0]) => suggest(bag).map((s) => [s.product.id, s.free])
  expect(ids([])).toEqual([])
  expect(ids([tee])).toEqual([
    ["teclado", false],
    ["parlante", false],
  ])
  expect(ids([{ ...tee, quantity: 2 }])).toEqual([
    ["cesta", true],
    ["mouse", true],
  ])
  expect(ids([{ ...tee, quantity: 3 }])).toEqual([])
})
it("valida los cuatro datos del registro", () => {
  const good = { nombre: "Ana", correo: "ana@correo.cl", region: "Maule", clave: "12345678" }
  expect(checkAccount(good)).toEqual({})
  expect(checkAccount({ nombre: " ", correo: "nombre@", region: "", clave: "123" })).toEqual({
    nombre: "Escribe tu nombre.",
    correo: "Escribe un correo completo, como nombre@correo.cl.",
    region: "Elige tu región.",
    clave: "Usa al menos 8 caracteres.",
  })
})
it.each([
  null,
  false,
  0,
  "x",
  {},
  { ...tee, id: "foo" },
  { ...tee, size: "Única" },
  ...[-1, 0, 0.3, 9, "2", null].map((quantity) => ({ ...tee, quantity })),
])("rechaza una línea inválida %o", (item) => {
  expect(validLine(item)).toBe(false)
  expect(validBag([item])).toBe(false)
})
it("separa variantes y controla duplicados y cotas", () => {
  expect(validBag([tee, tee])).toBe(false)
  expect(validBag(null)).toBe(false)
  expect(validBag([tee])).toBe(true)
  expect(lineKey(tee)).toBe("audio-pro-Grafito")
  const one = setQuantity([], tee, 1),
    two = setQuantity(one, { ...tee, size: "Negro" }, 1)
  expect(setQuantity(two, tee, MAX + 1)).toBe(two)
  expect(two).toHaveLength(2)
  expect(setQuantity(two, tee, 0)).toEqual([{ ...tee, size: "Negro" }])
  expect(setQuantity(two, tee, 2)[0].quantity).toBe(2)
  expect(one[0].quantity).toBe(1)
  expect(units(two)).toBe(2)
  expect(subtotal(two)).toBe(69980)
  expect(total(two)).toBe(73970)
  expect(money(total(two))).toBe("$73.970")
  expect(delivery([])).toBe(0)
  expect(delivery(setQuantity(two, tee, 2))).toBe(0)
  expect(total(setQuantity(two, tee, 2))).toBe(104970)
  const full = Array.from({ length: 26 }, () => ({ ...tee }))
  expect(validBag(full)).toBe(false)
  expect(setQuantity(full.slice(0, 25), { ...tee, size: "Negro" }, 1)).toHaveLength(25)
})
it("respeta el stock de cada variante", () => {
  const [first, second, ...rest] = demo
  const [a, b] = first.variants
  setCatalog([
    {
      ...first,
      variants: [
        { ...a, stock: 0 },
        { ...b, stock: 3 },
      ],
    },
    { ...second, variants: second.variants.map((v) => ({ ...v, stock: 0 })) },
    ...rest,
  ])
  const black = { ...tee, size: "Negro" }
  expect(defaultLine(products[0])).toEqual(black)
  expect([soldOut(products[0]), soldOut(products[1])]).toEqual([false, true])
  expect(addLines([], [tee])).toEqual([])
  expect(addLines([], [{ ...black, quantity: 5 }])).toEqual([{ ...black, quantity: 3 }])
  expect(suggest([black]).map((s) => s.product.id)).not.toContain("teclado")
  localStorage.setItem(
    "premium-max.v1",
    JSON.stringify({ bag: [tee, null, 1, { ...black, quantity: 8 }], likes: [] }),
  )
  expect(readSession().bag).toEqual([{ ...black, quantity: 3 }])
})
it("recupera únicamente productos que siguen disponibles", () => {
  expect(readSession()).toEqual(empty)
  localStorage.setItem("premium-max.v1", JSON.stringify({ bag: [tee], likes: ["audio-pro", "fake"] }))
  expect(readSession()).toEqual({ bag: [tee], likes: ["audio-pro"] })
  localStorage.setItem("premium-max.v1", "??")
  expect(readSession()).toEqual(empty)
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw Error()
  })
  expect(readSession()).toEqual(empty)
})
