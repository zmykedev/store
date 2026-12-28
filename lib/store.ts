import { PACK_ID, PACK_IMAGE, PACK_PAGE, PAIR_IMAGE, singleSizes } from "./pack.ts"
/** Pestañas fijas de la tienda: ninguna categoría puede llamarse igual. */
export const ALL = "Todo"
export const FAVORITES = "Favoritos"
/** `stock` null es sin límite, porque se pide al proveedor por cada venta. 0 es agotada. */
export type Variant = { name: string; price: number; stock: number | null }
/** Producto como lo entrega GET /api/catalog. */
export type CatalogItem = {
  id: string
  name: string
  category: string
  description: string
  details: string
  photos: string[]
  variants: Variant[]
}
export type Product = CatalogItem & {
  /** El menor de sus variantes. */
  price: number
  sizes: string[]
  /** Página propia para elegir opciones. Estos productos no se agregan directo desde la tienda. */
  page?: string
  /** Modelo de la vista 3D, oculta por ahora (lib/features.ts). */
  shape?: "headphones" | "tumbler" | "lamp" | "speaker"
  hex?: string
}
const productOf = (item: CatalogItem): Product => ({
  ...item,
  price: Math.min(...item.variants.map((v) => v.price)),
  sizes: item.variants.map((v) => v.name),
  ...(item.id === PACK_ID && {
    page: PACK_PAGE,
    photos: item.photos.length ? item.photos : [PACK_IMAGE],
  }),
})
/** Vacío hasta que setCatalog() recibe los productos de la base. */
export let products: Product[] = []
export let categories: string[] = []
export function setCatalog(items: CatalogItem[]) {
  products = items.map(productOf)
  categories = [...new Set(products.map((p) => p.category))]
}
export const byId = (id: string) => products.find((p) => p.id === id)
export const imageOf = (p: Product) => p.photos[0] ?? "/images/sin-foto.svg"
const variantOf = ({ id, size }: Line) => byId(id)?.variants.find((v) => v.name === size)
/** Precio de una unidad de esa línea, según la variante elegida. */
export const priceOf = (line: Line) => variantOf(line)!.price
export const lineImage = ({ id, size }: Line) =>
  id === PACK_ID && singleSizes.includes(size) ? PAIR_IMAGE : imageOf(byId(id)!)
export const soldOut = (p: Product) => p.variants.every((v) => v.stock === 0)
export const money = (amount: number) => "$" + new Intl.NumberFormat("es-CL").format(amount)
export const sorts = ["Destacados", "Menor precio", "Mayor precio"] as const
export type Sort = (typeof sorts)[number]
/** Sin tildes ni mayúsculas, para comparar textos. */
export const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
export function selectProducts(category = ALL, sort: Sort = "Destacados", query = "") {
  const matches = products.filter(
    (p) =>
      (category === ALL || p.category === category) &&
      plain([p.name, p.category, p.description, p.details, ...p.sizes].join(" ")).includes(plain(query)),
  )
  return sort === "Destacados"
    ? matches
    : matches.sort((a, b) => (a.price - b.price) * (sort === "Menor precio" ? 1 : -1))
}
export type Line = { id: string; size: string; quantity: number }
export const lineKey = (line: Line) => line.id + "-" + line.size
export const MAX = 8
/** Unidades que se pueden llevar de esa variante. */
export const limitOf = (line: Line) => {
  const variant = variantOf(line)
  return variant ? Math.min(MAX, variant.stock ?? MAX) : 0
}
export function validLine(item: unknown): item is Line {
  if (!item || typeof item !== "object") return false
  const line = item as Line
  return Number.isInteger(line.quantity) && line.quantity > 0 && line.quantity <= limitOf(line)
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
/** Deja lo que todavía se puede comprar: un producto pudo ocultarse, agotarse o quedar con menos stock. */
function available(bag: unknown): Line[] {
  if (!Array.isArray(bag)) return []
  const lines = bag.flatMap((item: Line | null) => {
    if (!item || typeof item !== "object") return []
    const { id, size, quantity } = item
    const line = { id, size, quantity: Math.min(quantity, limitOf(item)) }
    return validLine(line) ? [line] : []
  })
  return validBag(lines) ? lines : []
}
export function readSession(): Session {
  try {
    const data = JSON.parse(localStorage.getItem("premium-max.v1") || "{}")
    return {
      bag: available(data.bag),
      likes: Array.isArray(data.likes) ? data.likes.filter(byId) : [],
    }
  } catch {
    return empty
  }
}
/** La primera variante que queda. */
export const defaultLine = (p: Product): Line => ({
  id: p.id,
  size: (p.variants.find((v) => v.stock !== 0) ?? p.variants[0]).name,
  quantity: 1,
})
export const quantityOf = (bag: Line[], line: Line) =>
  bag.find((l) => lineKey(l) === lineKey(line))?.quantity ?? 0
/** Suma las unidades de cada línea hasta el límite de su variante. Sin cambios devuelve el mismo arreglo. */
export const addLines = (bag: Line[], lines: Line[]) =>
  lines.reduce((all, line) => {
    const had = quantityOf(all, line)
    const max = limitOf(line)
    return had < max ? setQuantity(all, line, Math.min(max, had + line.quantity)) : all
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
  const out = products.filter((p) => !p.page && !soldOut(p) && !bag.some((l) => l.id === p.id))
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
