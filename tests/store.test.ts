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
  canAdd,
  defaultLine,
  checkAccount,
} from "@/lib/store"
import { plan, progress, combine, validTask } from "@/lib/tasks"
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
it("protege los hitos y recalcula en base a estados guardados", () => {
  expect(validTask(null)).toBe(false)
  expect(validTask({ ...plan[0], label: "otro" })).toBe(false)
  expect(validTask({ ...plan[0], status: "constructor" })).toBe(false)
  expect(combine([{ ...plan[0], status: "todo" }])[0].status).toBe("todo")
  expect(progress(plan.map((row) => ({ ...row, status: "done" })))).toBe(100)
  expect(progress(plan.map((row) => ({ ...row, status: "todo" })))).toBe(0)
})
