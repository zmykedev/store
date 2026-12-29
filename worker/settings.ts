import type { Bindings } from "./api"
import { money, regions } from "../lib/store.ts"
import { noTerms, type ReturnTerms, type Seller, type ShippingTerms, type Terms } from "../lib/terms.ts"

export type Bank = {
  holder: string
  rut: string
  bank: string
  type: string
  number: string
  email: string
}
export type Settings = Terms & { bank: Bank | null }
type Errors = Record<string, string>
type Cleaned = { value: unknown } | { errors: Errors }

/** Deja el RUT como 12.345.678-5, o devuelve null si el dígito verificador no corresponde. */
export function rutOf(text: string) {
  const match = /^(\d{7,8})([\dK])$/.exec(text.toUpperCase().replace(/[.\s-]/g, ""))
  if (!match) return null
  const [, body, digit] = match
  const sum = [...body].reverse().reduce((all, n, i) => all + Number(n) * (2 + (i % 6)), 0)
  if ("0123456789K0"[11 - (sum % 11)] !== digit) return null
  return body.replace(/\B(?=(\d{3})+$)/g, ".") + "-" + digit
}
/** Acepta un número chileno con o sin +56, o uno extranjero que empiece con +. */
export function whatsappOf(text: string) {
  const compact = text.replace(/[\s().-]/g, "")
  if (/^9\d{8}$/.test(compact)) return "56" + compact
  const digits = compact.replace(/^\+/, "")
  if (digits.startsWith("56")) return /^569\d{8}$/.test(digits) ? digits : null
  return /^\+[1-9]\d{7,14}$/.test(compact) ? digits : null
}

/** Lee los campos de un formulario y junta los errores de todos, para mostrarlos de una vez. */
function reader(input: Record<string, unknown>) {
  const errors: Errors = {}
  const raw = (key: string) => (typeof input[key] === "string" ? input[key].trim() : "")
  const text = (key: string, message: string) => {
    const value = raw(key)
    if (!value) errors[key] = message
    else if (value.length > 200) errors[key] = "Usa 200 caracteres como máximo."
    return value
  }
  const parsed = (key: string, parse: (value: string) => string | null, message: string) => {
    const value = parse(raw(key))
    if (value === null) errors[key] = message
    return value ?? ""
  }
  const whole = (key: string, value: unknown, max: number, min = 0) => {
    const ok = typeof value === "number" && Number.isInteger(value) && value >= min && value <= max
    if (!ok) errors[key] = `Escribe un número entero entre ${min} y ${max}.`
    return ok ? value : 0
  }
  const rut = (key: string) => parsed(key, rutOf, "Revisa el RUT: el dígito verificador no coincide.")
  const mail = (key: string) =>
    parsed(
      key,
      (value) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 200 ? value : null),
      "Escribe un correo completo, como nombre@correo.cl.",
    )
  const done = (value: unknown): Cleaned => (Object.keys(errors).length ? { errors } : { value })
  return { errors, raw, text, parsed, whole, rut, mail, done }
}
const MAX_PRICE = 1_000_000
const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v)
const sections: Record<keyof Settings, (input: Record<string, unknown>) => Cleaned> = {
  seller(input) {
    const { errors, raw, text, rut, mail, done } = reader(input)
    const representative = raw("representative")
    if (representative.length > 200) errors.representative = "Usa 200 caracteres como máximo."
    return done({
      name: text("name", "Escribe el nombre o la razón social."),
      rut: rut("rut"),
      address: text("address", "Escribe el domicilio."),
      email: mail("email"),
      representative,
    } satisfies Seller)
  },
  whatsapp(input) {
    const { parsed, done } = reader(input)
    return done(
      parsed("number", whatsappOf, "Escribe el número completo, como +56 9 1234 5678.") satisfies string,
    )
  },
  shipping(input) {
    const { errors, whole, done } = reader(input)
    const own: Record<string, number> = {}
    for (const [region, price] of Object.entries(isRecord(input.regions) ? input.regions : {})) {
      if (!regions.includes(region)) errors.regions = "Hay una región que no existe."
      else own[region] = whole("regions." + region, price, MAX_PRICE)
    }
    const terms: ShippingTerms = {
      price: whole("price", input.price, MAX_PRICE),
      freeFrom: input.freeFrom === null ? null : whole("freeFrom", input.freeFrom, 10 * MAX_PRICE, 1),
      regions: own,
      minDays: whole("minDays", input.minDays, 90, 1),
      maxDays: whole("maxDays", input.maxDays, 90, 1),
    }
    if (!errors.minDays && !errors.maxDays && terms.maxDays < terms.minDays)
      errors.maxDays = "El plazo máximo no puede ser menor que el mínimo."
    return done(terms)
  },
  returns(input) {
    const { errors, raw, done } = reader(input)
    const paidBy = raw("paidBy") as ReturnTerms["paidBy"]
    if (paidBy !== "store" && paidBy !== "customer") errors.paidBy = "Elige quién paga la devolución."
    return done({ paidBy } satisfies ReturnTerms)
  },
  bank(input) {
    const { text, parsed, rut, mail, done } = reader(input)
    return done({
      holder: text("holder", "Escribe el titular de la cuenta."),
      rut: rut("rut"),
      bank: text("bank", "Escribe el banco."),
      type: text("type", "Escribe el tipo de cuenta."),
      number: parsed(
        "number",
        (value) => (/^\d[\d -]{2,28}\d$/.test(value) ? value.replace(/[ -]/g, "") : null),
        "Escribe el número de cuenta, solo con números.",
      ),
      email: mail("email"),
    } satisfies Bank)
  },
}

type Row = { section: string; value: unknown }
const collect = (rows: Row[]) => Object.fromEntries(rows.map((row) => [row.section, row.value]))
/** Lo que se puede publicar. Nunca incluye los datos bancarios. */
export async function readTerms(db: Bindings["DB"]): Promise<Terms> {
  const { results } = await db
    .prepare("select section, value from store_settings where section <> 'bank'")
    .bind()
    .all<Row>()
  return { ...noTerms, ...collect(results) }
}
/** Todo, también lo privado: solo para rutas que ya comprobaron la sesión del dueño. */
export async function readSettings(db: Bindings["DB"]): Promise<Settings> {
  const { results } = await db.prepare("select section, value from store_settings").bind().all<Row>()
  return { ...noTerms, bank: null, ...collect(results) }
}
/** Guarda una sección. Devuelve los errores por campo, o null si quedó guardada. */
export async function saveSetting(db: Bindings["DB"], section: unknown, input: unknown) {
  if (typeof section !== "string" || !Object.hasOwn(sections, section) || !isRecord(input))
    return { section: "Sección desconocida." }
  const cleaned = sections[section as keyof Settings](input)
  if ("errors" in cleaned) return cleaned.errors
  await db
    .prepare(
      `insert into store_settings (section, value) values (?, ?::jsonb)
       on conflict (section) do update set value = excluded.value, updated_at = now()`,
    )
    .bind(section, JSON.stringify(cleaned.value))
    .run()
  return null
}
/** La cuenta en texto. Solo la reciben el dueño y quien acaba de hacer un pedido. */
export const bankText = (bank: Bank) =>
  [
    `Titular: ${bank.holder}`,
    `RUT: ${bank.rut}`,
    `Banco: ${bank.bank}`,
    `Tipo de cuenta: ${bank.type}`,
    `Número de cuenta: ${bank.number}`,
    `Correo: ${bank.email}`,
  ].join("\n")
/** Mensaje con los datos para transferir. El dueño lo envía por WhatsApp cuando confirma el pedido. */
export const transferMessage = (order: { name: string; number: number; total: number }, bank: Bank) =>
  [
    `Hola, ${order.name}. Confirmamos tu pedido ${order.number}.`,
    `Total a transferir: ${money(order.total)}`,
    "",
    bankText(bank),
    "",
    `Escribe "Pedido ${order.number}" en el comentario y envíanos el comprobante por este chat.`,
  ].join("\n")
