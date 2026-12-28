/** Condiciones de la tienda. El dueño las guarda en /admin/; mientras falte una, vale null y nada la promete. */
export type Seller = {
  name: string
  rut: string
  address: string
  email: string
  /** Solo si el vendedor es una empresa. */
  representative: string
}
export type ShippingTerms = {
  price: number
  /** Subtotal desde el que el envío es gratis, o null si nunca lo es. */
  freeFrom: number | null
  /** Regiones con un precio distinto del general. */
  regions: Record<string, number>
  /** Plazo de entrega en días hábiles. */
  minDays: number
  maxDays: number
}
/** Quién paga el envío de vuelta cuando el cliente se arrepiente. Si hay una falla, siempre la tienda. */
export type ReturnTerms = { paidBy: "store" | "customer" }
export type Terms = {
  seller: Seller | null
  /** Solo dígitos, con código de país. */
  whatsapp: string | null
  shipping: ShippingTerms | null
  returns: ReturnTerms | null
}
export const noTerms: Terms = { seller: null, whatsapp: null, shipping: null, returns: null }
/** Horario de atención definido en la HU-23. */
export const HOURS = "Lunes a viernes, 10:00 a 19:00"
/** Días para devolver desde la recepción, y meses de garantía legal (HU-16, Ley 19.496). */
export const RETURN_DAYS = 10
export const WARRANTY_MONTHS = 6
export const POLICIES = "/politicas/"

/** Costo del envío, o null si el dueño todavía no lo define. Sin región usa el precio general. */
export function shippingFor(subtotal: number, region: string, { shipping }: Pick<Terms, "shipping">) {
  if (!shipping) return null
  if (shipping.freeFrom !== null && subtotal >= shipping.freeFrom) return 0
  return Object.hasOwn(shipping.regions, region) ? shipping.regions[region] : shipping.price
}
export const deliveryTime = ({ minDays, maxDays }: ShippingTerms) =>
  minDays === maxDays
    ? `${maxDays} ${maxDays === 1 ? "día hábil" : "días hábiles"}`
    : `entre ${minDays} y ${maxDays} días hábiles`
export const whatsappLink = (number: string, text = "") =>
  "https://wa.me/" + number + (text ? "?text=" + encodeURIComponent(text) : "")
/** 56912345678 se lee como +56 9 1234 5678. */
export const phone = (number: string) => "+" + number.replace(/^56(9)(\d{4})(\d{4})$/, "56 $1 $2 $3")
