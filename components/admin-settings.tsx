"use client"
import { useEffect, useState, type FormEvent } from "react"
import { regions } from "@/lib/store"
import { phone, type ShippingTerms } from "@/lib/terms"
import type { Settings } from "@/worker/settings"

type Values = Record<string, string>
type Field = {
  key: string
  label: string
  hint?: string
  inputMode?: "numeric" | "tel" | "email"
  options?: [value: string, label: string][]
}
type Group = {
  id: keyof Settings
  title: string
  note: string
  fields: Field[]
  /** Valores iniciales: los guardados o, si no hay, los propuestos. */
  start: (settings: Settings) => Values
  value: (values: Values) => unknown
}
const number = (text = "") => {
  const digits = text.replace(/[$.\s]/g, "")
  return digits === "" ? null : Number(digits)
}
const text = (source: object | null): Values =>
  Object.fromEntries(Object.entries(source ?? {}).map(([key, value]) => [key, String(value ?? "")]))
/** Lo que el código mostraba antes. Es solo una propuesta: no se publica hasta que el dueño la guarda. */
const proposal: ShippingTerms = { price: 3990, freeFrom: 80000, regions: {}, minDays: 10, maxDays: 20 }
const regionKey = "regions."
const groups: Group[] = [
  {
    id: "whatsapp",
    title: "WhatsApp de la tienda",
    note: "Se publica. Activa el botón para escribirte.",
    fields: [{ key: "number", label: "Número", inputMode: "tel" }],
    start: ({ whatsapp }) => ({ number: whatsapp ? phone(whatsapp) : "" }),
    value: (values) => values,
  },
  {
    id: "seller",
    title: "Datos del vendedor",
    note: "Se publican en las políticas, porque la ley pide identificar a quien vende.",
    fields: [
      { key: "name", label: "Nombre o razón social" },
      { key: "rut", label: "RUT" },
      { key: "address", label: "Domicilio" },
      { key: "email", label: "Correo de contacto", inputMode: "email" },
      { key: "representative", label: "Representante legal", hint: "Solo si vendes como empresa." },
    ],
    start: ({ seller }) => text(seller),
    value: (values) => values,
  },
  {
    id: "shipping",
    title: "Envío",
    note: "Se publica y se suma al total de cada pedido.",
    fields: [
      { key: "price", label: "Costo general, en pesos", inputMode: "numeric" },
      {
        key: "freeFrom",
        label: "Envío gratis desde, en pesos",
        hint: "Vale para todas las regiones. Déjalo vacío si nunca es gratis.",
        inputMode: "numeric",
      },
      { key: "minDays", label: "Plazo mínimo, en días hábiles", inputMode: "numeric" },
      { key: "maxDays", label: "Plazo máximo, en días hábiles", inputMode: "numeric" },
    ],
    start: ({ shipping }) => {
      const { regions: own, ...rest } = shipping ?? proposal
      return {
        ...text(rest),
        ...Object.fromEntries(
          Object.entries(own).map(([name, price]) => [regionKey + name, String(price)]),
        ),
      }
    },
    value: (values) => ({
      price: number(values.price),
      freeFrom: number(values.freeFrom),
      minDays: number(values.minDays),
      maxDays: number(values.maxDays),
      regions: Object.fromEntries(
        regions
          .map((name) => [name, number(values[regionKey + name])] as const)
          .filter(([, price]) => price !== null),
      ),
    }),
  },
  {
    id: "returns",
    title: "Devoluciones",
    note: "Se publica. Si el producto falla, el envío siempre lo paga la tienda.",
    fields: [
      {
        key: "paidBy",
        label: "Si el cliente se arrepiente, el envío de vuelta lo paga",
        options: [
          ["", "Elige una opción"],
          ["store", "La tienda"],
          ["customer", "El cliente"],
        ],
      },
    ],
    start: ({ returns }) => text(returns),
    value: (values) => values,
  },
  {
    id: "bank",
    title: "Cuenta para transferencias",
    note: "Privada. No aparece en la tienda: se usa en el mensaje que envías al confirmar un pedido.",
    fields: [
      { key: "holder", label: "Titular" },
      { key: "rut", label: "RUT del titular" },
      { key: "bank", label: "Banco" },
      { key: "type", label: "Tipo de cuenta" },
      { key: "number", label: "Número de cuenta", inputMode: "numeric" },
      { key: "email", label: "Correo para el comprobante", inputMode: "email" },
    ],
    start: ({ bank }) => text(bank),
    value: (values) => values,
  },
]

function Section({ group, settings }: { group: Group; settings: Settings }) {
  const [values, setValues] = useState(() => group.start(settings))
  const [errors, setErrors] = useState<Values>({})
  const [state, setState] = useState<"idle" | "busy" | "saved" | "failed">("idle")
  const [exists, setExists] = useState(settings[group.id] !== null)
  const change = (key: string, value: string) => {
    setValues((all) => ({ ...all, [key]: value }))
    setErrors(({ [key]: _, ...rest }) => rest)
    setState("idle")
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (state === "busy") return
    setState("busy")
    setErrors({})
    try {
      const response = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section: group.id, value: group.value(values) }),
      })
      const data = (await response.json()) as Settings & { errors?: Values }
      if (response.status === 422) {
        setErrors(data.errors ?? {})
        return setState("idle")
      }
      if (!response.ok) return setState("failed")
      // El servidor ordena algunos datos, como el RUT: se muestran como quedaron.
      setValues(group.start(data))
      setExists(true)
      setState("saved")
    } catch {
      setState("failed")
    }
  }
  const field = ({ key, label, hint, options, inputMode }: Field) => {
    const id = group.id + "-" + key
    const common = {
      id,
      value: values[key] ?? "",
      "aria-invalid": !!errors[key],
      "aria-describedby": errors[key] ? id + "-error" : hint ? id + "-hint" : undefined,
    }
    return (
      <div className="fld" key={key}>
        <label htmlFor={id}>{label}</label>
        {options ? (
          <select {...common} onChange={(e) => change(key, e.target.value)}>
            {options.map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        ) : (
          <input
            {...common}
            inputMode={inputMode}
            autoComplete="off"
            onChange={(e) => change(key, e.target.value)}
          />
        )}
        {hint && (
          <span className="note" id={id + "-hint"}>
            {hint}
          </span>
        )}
        {errors[key] && (
          <span className="err" id={id + "-error"} role="alert">
            {errors[key]}
          </span>
        )}
      </div>
    )
  }
  const inRegions = Object.keys(errors).some((key) => key.startsWith("regions"))
  return (
    <details className="set">
      <summary>
        {group.title}
        <span>{exists ? "Guardado" : "Falta"}</span>
      </summary>
      <form className="form" onSubmit={submit} noValidate>
        <p className="note">{group.note}</p>
        {group.id === "shipping" && !exists && (
          <p className="tag">
            Estos valores son una propuesta. Cámbialos si hace falta: se publican cuando los guardas.
          </p>
        )}
        {group.fields.map(field)}
        {group.id === "shipping" && (
          <details open={inRegions || undefined}>
            <summary>Regiones con otro costo</summary>
            <div className="form">
              <p className="note">Deja vacías las que usan el costo general.</p>
              {regions.map((name) =>
                field({ key: regionKey + name, label: name, inputMode: "numeric" }),
              )}
            </div>
          </details>
        )}
        <button type="submit" className="go press" aria-busy={state === "busy"}>
          {state === "busy" ? "Guardando…" : "Guardar"}
        </button>
        <p role="status">{state === "saved" ? "Guardado." : ""}</p>
        {state === "failed" && (
          <p className="err" role="alert">
            No pudimos guardar. Vuelve a intentarlo.
          </p>
        )}
      </form>
    </details>
  )
}
export function StoreSettings() {
  const [settings, setSettings] = useState<Settings | "error">()
  useEffect(() => {
    let active = true
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then(
        (data: Settings) => active && setSettings(data),
        () => active && setSettings("error"),
      )
    return () => {
      active = false
    }
  }, [])
  return (
    <section className="pcol">
      <h2>Datos de la tienda</h2>
      {!settings && <p role="status">Cargando…</p>}
      {settings === "error" && (
        <p className="err" role="alert">
          No pudimos leer los datos de la tienda. Vuelve a cargar la página.
        </p>
      )}
      {typeof settings === "object" && (
        <div>
          {groups.map((group) => (
            <Section key={group.id} group={group} settings={settings} />
          ))}
        </div>
      )}
    </section>
  )
}
