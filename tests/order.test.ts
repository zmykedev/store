import { expect, it } from "vitest"
import { comunas, regions } from "@/lib/comunas"
import { blankCustomer, checkCustomer, mobile } from "@/lib/order"
const good = {
  ...blankCustomer,
  name: "Ana",
  phone: "912345678",
  region: "Ñuble",
  comuna: "Chillán",
  address: "Calle 1",
}
it("reconoce un celular chileno escrito de varias formas", () => {
  for (const text of ["912345678", "9 1234 5678", "+56 9 1234 5678", "56912345678", "(9) 1234-5678"])
    expect(mobile(text), text).toBe("+56912345678")
  for (const text of ["", "12345678", "22345678", "2 2345 6789", "+54 9 1234 5678", "9 1234 567a"])
    expect(mobile(text), text).toBeNull()
})
it("revisa cada dato de entrega", () => {
  expect(checkCustomer(good)).toEqual({})
  expect(checkCustomer({ ...good, address: "Parcela El Roble s/n" })).toEqual({})
  expect(checkCustomer({ ...good, address: "Calle" }).address).toMatch(/número/)
  const long = "1".repeat(201)
  expect(Object.keys(checkCustomer({ ...good, name: long, address: long, extra: long }))).toEqual([
    "name",
    "address",
    "extra",
  ])
  expect(checkCustomer({ ...good, comuna: "Talca" })).toHaveProperty("comuna")
})
it("tiene las 346 comunas en 16 regiones, sin repetir", () => {
  expect(regions).toHaveLength(16)
  const all = Object.values(comunas).flat()
  expect(all).toHaveLength(346)
  expect(new Set(all).size).toBe(346)
})
