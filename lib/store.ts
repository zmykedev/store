import { demoProducts } from "./demo-catalog.ts"
export const categories = ["Todo", "Tecnología", "Hogar", "Organización", "Oficina", "Accesorios"] as const
export type Category = (typeof categories)[number]
export type Product = {
  id: string
  name: string
  category: Exclude<Category, "Todo">
  color: string
  hex: string
  price: number
  sizes: string[]
  cut: string
  description: string
  fabric: string
  shape?: "headphones" | "tumbler" | "lamp" | "speaker"
}
export const products: Product[] = demoProducts
export const byId = (id: string) => products.find((p) => p.id === id)
export const imageOf = (p: Product) => "/images/" + p.id + ".webp"
export const money = (amount: number) => "$" + new Intl.NumberFormat("es-CL").format(amount)
export const sizes = [...new Set(products.flatMap((p) => p.sizes))]
export const sorts = ["Destacados", "Precio más bajo", "Precio más alto"] as const
export type Filters = { size: string; max: number; sort: (typeof sorts)[number] }
export const defaults: Filters = { size: "", max: 75000, sort: "Destacados" }
const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
export function selectProducts(category: Category = "Todo", filters: Filters = defaults, query = "") {
  const matches = products.filter(
    (p) =>
      (category === "Todo" || p.category === category) &&
      (!filters.size || p.sizes.includes(filters.size)) &&
      p.price <= filters.max &&
      normalize([p.name, p.color, p.category, p.cut, p.fabric].join(" ")).includes(normalize(query)),
  )
  return filters.sort === sorts[0]
    ? matches
    : matches.sort((a, b) => (a.price - b.price) * (filters.sort === sorts[1] ? 1 : -1))
}
export type Line = { id: string; size: string; quantity: number }
export const lineKey = (line: Line) => line.id + "-" + line.size
export const MAX = 8
export function validLine(item: unknown): item is Line {
  if (!item || typeof item !== "object") return false
  const { id, size, quantity } = item as Line
  return (
    !!byId(id)?.sizes.includes(size) && Number.isInteger(quantity) && quantity > 0 && quantity <= MAX
  )
}
export function validBag(value: unknown): value is Line[] {
  return (
    Array.isArray(value) &&
    value.length <= 25 &&
    value.every(validLine) &&
    new Set(value.map(lineKey)).size === value.length
  )
}
export function setQuantity(lines: Line[], item: Line, quantity: number) {
  const rest = lines.filter((line) => lineKey(line) !== lineKey(item))
  const next = { ...item, quantity }
  if (quantity === 0) return rest
  if (!validLine(next)) return lines
  if (rest.length === lines.length) return lines.length < 25 ? [...lines, next] : lines
  return lines.map((line) => (lineKey(line) === lineKey(item) ? next : line))
}
export const units = (lines: Line[]) => lines.reduce((sum, line) => sum + line.quantity, 0)
export const subtotal = (lines: Line[]) =>
  lines.reduce((sum, line) => sum + line.quantity * byId(line.id)!.price, 0)
export const delivery = (lines: Line[]) => (subtotal(lines) >= 80000 || lines.length === 0 ? 0 : 3990)
export const total = (lines: Line[]) => subtotal(lines) + delivery(lines)
export type Session = { bag: Line[]; likes: string[] }
export const empty: Session = { bag: [], likes: [] }
export function readSession(): Session {
  try {
    const data = JSON.parse(localStorage.getItem("premium-max.v1") || "{}")
    return {
      bag: validBag(data.bag) ? data.bag : [],
      likes: Array.isArray(data.likes) ? data.likes.filter(byId) : [],
    }
  } catch {
    return empty
  }
}
export const looks = [
  { id:"audio-pro", lines:["Todo en un","solo lugar."], title:"Tecnología para tu día", alt:"Audífonos y objetos de uso diario en una bodega de diseño", category:"Tecnología" as const },
  { id:"termo", lines:["Tu hogar,","a tu manera."], title:"Hogar funcional", alt:"Vaso térmico verde salvia en un ambiente de hogar", category:"Hogar" as const },
  { id:"lampara", lines:["Espacios que","te inspiran."], title:"Renueva tu espacio", alt:"Lámpara de escritorio y accesorios para organizar espacios", category:"Oficina" as const },
]
