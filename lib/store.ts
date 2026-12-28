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
export const sorts = ["Destacados", "Menor precio", "Mayor precio"] as const
export type Sort = (typeof sorts)[number]
const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
export function selectProducts(category: Category = "Todo", sort: Sort = "Destacados", query = "") {
  const matches = products.filter(
    (p) =>
      (category === "Todo" || p.category === category) &&
      normalize([p.name, p.color, p.category, p.cut, p.fabric].join(" ")).includes(normalize(query)),
  )
  return sort === "Destacados"
    ? matches
    : matches.sort((a, b) => (a.price - b.price) * (sort === "Menor precio" ? 1 : -1))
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
export const SHIPPING = 3990
export const FREE_FROM = 80000
export const delivery = (lines: Line[]) =>
  subtotal(lines) >= FREE_FROM || lines.length === 0 ? 0 : SHIPPING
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
export const sets = {
  hogar: ["termo", "lampara", "cesta"],
  escritorio: ["teclado", "mouse", "soporte"],
}
export const defaultLine = (p: Product): Line => ({ id: p.id, size: p.sizes[0], quantity: 1 })
/** Suma una unidad por línea; respeta los límites de setQuantity. */
export const addLines = (bag: Line[], lines: Line[]) =>
  lines.reduce((all, line) => {
    const found = all.find((l) => lineKey(l) === lineKey(line))
    return setQuantity(all, line, (found?.quantity ?? 0) + 1)
  }, bag)
export const canAdd = (bag: Line[], line: Line) => addLines(bag, [line]) !== bag
export const regions = [
  "Arica y Parinacota",
  "Tarapacá",
  "Antofagasta",
  "Atacama",
  "Coquimbo",
  "Valparaíso",
  "Metropolitana de Santiago",
  "O’Higgins",
  "Maule",
  "Ñuble",
  "Biobío",
  "La Araucanía",
  "Los Ríos",
  "Los Lagos",
  "Aysén",
  "Magallanes",
]
export type Account = { nombre: string; correo: string; region: string; clave: string }
export type AccountErrors = Partial<Record<keyof Account, string>>
export function checkAccount(f: Account) {
  const errors: AccountErrors = {}
  if (!f.nombre.trim()) errors.nombre = "Escribe tu nombre."
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.correo.trim()))
    errors.correo = "Escribe un correo completo, como nombre@correo.cl."
  if (!f.region) errors.region = "Elige tu región."
  if (f.clave.length < 8) errors.clave = "Usa al menos 8 caracteres."
  return errors
}
