import { demoProducts } from "./demo-catalog.ts"
export const categories = [
  "Todo",
  "Tecnología",
  "Hogar",
  "Organización",
  "Oficina",
  "Accesorios",
  "Verano",
] as const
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
  sku?: string
  /** Precio o foto propios de una variante. Con variantes de distinto precio, `price` es el menor. */
  variants?: Record<string, { price?: number; image?: string }>
  /** Página propia para elegir opciones. Estos productos no se agregan directo desde la tienda. */
  page?: string
  shape?: "headphones" | "tumbler" | "lamp" | "speaker"
}
export const products: Product[] = demoProducts
export const byId = (id: string) => products.find((p) => p.id === id)
export const imageOf = (p: Product) => "/images/" + p.id + ".webp"
/** Precio de una unidad de esa línea, según la variante elegida. */
export const priceOf = ({ id, size }: Line) => byId(id)!.variants?.[size]?.price ?? byId(id)!.price
export const lineImage = ({ id, size }: Line) => byId(id)!.variants?.[size]?.image ?? imageOf(byId(id)!)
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
export const plural = (n: number) => n + (n === 1 ? " producto" : " productos")
export const units = (lines: Line[]) => lines.reduce((sum, line) => sum + line.quantity, 0)
export const subtotal = (lines: Line[]) =>
  lines.reduce((sum, line) => sum + line.quantity * priceOf(line), 0)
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
export const quantityOf = (bag: Line[], line: Line) =>
  bag.find((l) => lineKey(l) === lineKey(line))?.quantity ?? 0
/** Suma las unidades de cada línea hasta MAX por variante. Sin cambios devuelve el mismo arreglo. */
export const addLines = (bag: Line[], lines: Line[]) =>
  lines.reduce((all, line) => {
    const had = quantityOf(all, line)
    return had < MAX ? setQuantity(all, line, Math.min(MAX, had + line.quantity)) : all
  }, bag)
export const removeLines = (bag: Line[], lines: Line[]) =>
  lines.reduce(
    (all, line) => setQuantity(all, line, Math.max(0, quantityOf(all, line) - line.quantity)),
    bag,
  )
/** Lo que entró de verdad al carro, para poder deshacerlo aunque se haya topado el límite. */
export const addedTo = (before: Line[], after: Line[], lines: Line[]) =>
  lines
    .map((line) => ({ ...line, quantity: quantityOf(after, line) - quantityOf(before, line) }))
    .filter((line) => line.quantity > 0)
/** Hasta dos productos para llegar al envío gratis: primero los más baratos que alcanzan por sí solos. */
export function suggest(bag: Line[]) {
  const missing = FREE_FROM - subtotal(bag)
  if (!bag.length || missing <= 0) return []
  const out = products.filter((p) => !p.page && !bag.some((l) => l.id === p.id))
  const enough = out.filter((p) => p.price >= missing).sort((a, b) => a.price - b.price)
  const low = out.filter((p) => p.price < missing).sort((a, b) => b.price - a.price)
  return [...enough, ...low].slice(0, 2).map((product) => ({ product, free: product.price >= missing }))
}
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
