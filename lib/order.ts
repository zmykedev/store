/** Datos y reglas de un pedido. Los usan el formulario, la administración y el servidor. */
import { comunas } from "./comunas.ts"
import { money } from "./store.ts"
import { phone } from "./terms.ts"

export const deliveries = { door: "En mi puerta", concierge: "En conserjería" } as const
export type DeliveryKind = keyof typeof deliveries
export type Customer = {
  name: string
  phone: string
  region: string
  comuna: string
  address: string
  extra: string
  delivery: DeliveryKind
}
export const blankCustomer: Customer = {
  name: "",
  phone: "",
  region: "",
  comuna: "",
  address: "",
  extra: "",
  delivery: "door",
}
export type CustomerErrors = Partial<Record<keyof Customer, string>>

/** Celular chileno con código de país, o nada si no lo es. La tienda escribe por WhatsApp: no sirve un fijo. */
export function mobile(text: string) {
  if (/[^\d\s()+.-]/.test(text)) return null
  const digits = text.replace(/\D/g, "").replace(/^56(?=9\d{8}$)/, "")
  return /^9\d{8}$/.test(digits) ? "+56" + digits : null
}
const limits = { name: 100, address: 200, extra: 100 }
export function checkCustomer(c: Customer) {
  const errors: CustomerErrors = {}
  const tooLong = (key: keyof typeof limits) =>
    c[key].trim().length > limits[key] && `Usa hasta ${limits[key]} caracteres.`
  const name = c.name.trim() ? tooLong("name") : "Escribe tu nombre y apellido."
  const address = !c.address.trim()
    ? "Escribe tu calle y número."
    : /\d|s\/n/i.test(c.address)
      ? tooLong("address")
      : "Agrega el número de la calle, o S/N si no tiene."
  const extra = tooLong("extra")
  if (name) errors.name = name
  if (!mobile(c.phone)) errors.phone = "Escribe un celular de 9 dígitos, como 9 1234 5678."
  if (!Object.hasOwn(comunas, c.region)) errors.region = "Elige tu región."
  else if (!comunas[c.region].includes(c.comuna)) errors.comuna = "Elige tu comuna."
  if (address) errors.address = address
  if (extra) errors.extra = extra
  if (!Object.hasOwn(deliveries, c.delivery)) errors.delivery = "Elige cómo entregarlo."
  return errors
}

export const stages = {
  new: "Nuevo",
  confirmed: "Confirmado",
  paid: "Pagado",
  shipped: "Despachado",
  cancelled: "Cancelado",
} as const
export type Stage = keyof typeof stages
/** A qué estados puede pasar un pedido desde cada uno. */
export const nextStages: Record<Stage, Stage[]> = {
  new: ["confirmed", "cancelled"],
  confirmed: ["paid", "cancelled"],
  paid: ["shipped", "cancelled"],
  shipped: [],
  cancelled: [],
}

export type Item = { product: string; variant: string; price: number; quantity: number }
export type Order = Customer & {
  number: number
  items: Item[]
  subtotal: number
  shipping: number
  total: number
}
export const placeOf = (o: Customer) =>
  [o.address, o.extra, o.comuna, o.region].filter(Boolean).join(", ")
/** Una compra al proveedor para cumplir un pedido. Interna: el cliente solo recibe `tracking`. */
export type Purchase = { supplierOrder: string; tracking: string | null; cost: number | null }
/** Aviso de despacho para el cliente, con los códigos de seguimiento que ya se conocen. */
export const shippedText = (o: Pick<Order, "name" | "number">, purchases: Purchase[]) => {
  const codes = [...new Set(purchases.flatMap((p) => p.tracking ?? []))]
  return (
    `Hola, ${o.name}. Tu pedido ${o.number} va en camino.` +
    (codes.length
      ? ` ${codes.length > 1 ? "Códigos" : "Código"} de seguimiento: ${codes.join(", ")}.`
      : "")
  )
}
/** El pedido completo en texto: es el mensaje de WhatsApp y también el comprobante que copia el cliente. */
export const orderText = (o: Order) =>
  [
    `Pedido ${o.number}`,
    "",
    ...o.items.map((i) => `${i.quantity} x ${i.product}, ${i.variant}: ${money(i.quantity * i.price)}`),
    "",
    `Subtotal: ${money(o.subtotal)}`,
    `Envío: ${o.shipping ? money(o.shipping) : "Gratis"}`,
    `Total: ${money(o.total)}`,
    "",
    `Nombre: ${o.name}`,
    `Teléfono: ${phone(o.phone.slice(1))}`,
    `Dirección: ${placeOf(o)}`,
    `Entrega: ${deliveries[o.delivery].toLowerCase()}`,
  ].join("\n")
