/** Píxel de Meta: mide qué anuncios traen visitas y pedidos. No envía datos personales. */
import { features } from "./features.ts"
import { byId, priceOf, type Line } from "./store.ts"

const KEY = "premium-max.anuncios"
export type Choice = "si" | "no"
type Event = "ViewContent" | "AddToCart" | "InitiateCheckout" | "Lead"
type Fbq = ((...args: unknown[]) => void) & {
  queue: unknown[]
  callMethod?: Fbq
  version: string
  loaded: boolean
  push: Fbq
}
declare global {
  interface Window {
    fbq?: Fbq
    _fbq?: Fbq
  }
}

export const hasPixel = () => /^\d{10,20}$/.test(features.metaPixel)
/** Lo que respondió el visitante, o nada si aún no responde. */
export function choice(): Choice | null {
  try {
    const saved = localStorage.getItem(KEY)
    return saved === "si" || saved === "no" ? saved : null
  } catch {
    return null
  }
}
// Lo que pasa antes de que el visitante responda. Se envía si acepta y se descarta si no.
let waiting: [Event, object][] = []

/** Carga el píxel. Es el código oficial de Meta, sin el script en línea que bloquea nuestra política. */
function load() {
  if (window.fbq) return window.fbq("consent", "grant")
  const fbq = ((...args: unknown[]) =>
    fbq.callMethod ? fbq.callMethod(...args) : fbq.queue.push(args)) as Fbq
  Object.assign(fbq, { push: fbq, loaded: true, version: "2.0", queue: [] })
  window.fbq = window._fbq = fbq
  const script = document.createElement("script")
  script.async = true
  script.src = "https://connect.facebook.net/es_LA/fbevents.js"
  document.head.append(script)
  // Sin esto, Meta registraría por su cuenta los botones y los formularios de la página.
  fbq("set", "autoConfig", false, features.metaPixel)
  fbq("init", features.metaPixel)
  fbq("track", "PageView")
}
/** Empieza a medir si el visitante ya aceptó en una visita anterior. */
export function start() {
  if (!hasPixel() || choice() !== "si") return
  load()
  for (const [event, data] of waiting) window.fbq!("track", event, data)
  waiting = []
}
export function choose(answer: Choice) {
  try {
    localStorage.setItem(KEY, answer)
  } catch {
    /* El almacenamiento puede estar bloqueado: se volverá a preguntar. */
  }
  if (answer === "si") return start()
  waiting = []
  window.fbq?.("consent", "revoke")
}
function track(event: Event, data: object) {
  if (!hasPixel()) return
  const answer = choice()
  if (answer === "si" && window.fbq) window.fbq("track", event, data)
  else if (answer !== "no") waiting.push([event, data])
}
export const trackLines = (event: Exclude<Event, "Lead">, lines: Line[]) =>
  track(event, {
    content_type: "product",
    content_ids: [...new Set(lines.map((l) => l.id))],
    value: lines.reduce((sum, l) => sum + priceOf(l) * l.quantity, 0),
    currency: "CLP",
  })
export function trackProduct(id: string) {
  const product = byId(id)
  if (!product) return
  track("ViewContent", {
    content_type: "product",
    content_ids: [id],
    value: product.price,
    currency: "CLP",
  })
}
/** Pedido guardado, todavía sin pagar: por eso es un contacto y no una compra. */
export const trackOrder = (total: number) => track("Lead", { value: total, currency: "CLP" })
/** Para las pruebas. */
export const forgetPixel = () => {
  waiting = []
  delete window.fbq
  delete window._fbq
}
