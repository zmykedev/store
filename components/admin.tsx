"use client"
import { useCallback, useEffect, useState, type FormEvent } from "react"
import { Eye, EyeOff } from "lucide-react"
import { Logo } from "./brand"
import { StoreSettings } from "./admin-settings"
import { Orders } from "./orders"
import { Backup } from "./backup"
import { ProductsAdmin } from "./products"

type Totals = { products: number; orders: number }
const missing = {
  servidor:
    "Esta dirección no tiene conectado el servidor de la tienda. Abre la administración desde Render.",
  base: "Falta definir DATABASE_URL en el servidor.",
  acceso:
    "Falta definir ADMIN_EMAIL o ADMIN_PASSWORD en el servidor, o la contraseña tiene menos de 12 caracteres.",
  tablas: "La base de datos todavía no tiene las tablas. Falta ejecutar npm run migrate en el servidor.",
  conexion: "El servidor no pudo usar la base de datos. Revisa DATABASE_URL y el registro del servidor.",
}
type View = "loading" | "login" | "error" | { missing: string } | Totals
/** 404: páginas publicadas sin servidor. 503: al servidor le falta algo y dice qué. */
async function whatIsMissing(response: Response) {
  if (response.status === 404) return missing.servidor
  if (response.status !== 503) return null
  const { reason } = (await response.json().catch(() => ({}))) as { reason?: keyof typeof missing }
  return (reason && missing[reason]) ?? null
}

const post = (path: string, data: unknown = {}) =>
  fetch("/api/admin/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
async function read(): Promise<View> {
  try {
    const response = await fetch("/api/admin", { cache: "no-store" })
    if (response.ok) return (await response.json()) as Totals
    if (response.status === 401) return "login"
    const text = await whatIsMissing(response)
    return text ? { missing: text } : "error"
  } catch {
    return "error"
  }
}
const loginErrors: Record<number, string> = {
  401: "El correo o la contraseña no coinciden.",
  429: "Hubo demasiados intentos. Espera 15 minutos y vuelve a intentarlo.",
}

function Login({ done }: { done: () => Promise<void> }) {
  const [mail, setMail] = useState("")
  const [password, setPassword] = useState("")
  const [shown, setShown] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!mail.trim() || !password) return setError("Escribe tu correo y tu contraseña.")
    setBusy(true)
    setError("")
    const response = await post("login", { email: mail, password }).catch(() => null)
    if (response?.ok) await done()
    else
      setError(
        (response && (loginErrors[response.status] ?? (await whatIsMissing(response)))) ??
          "No pudimos iniciar la sesión. Vuelve a intentarlo.",
      )
    setBusy(false)
  }
  return (
    <form className="form" onSubmit={submit} noValidate>
      <label className="fld">
        <span>Correo</span>
        <input
          type="email"
          name="email"
          autoComplete="username"
          value={mail}
          onChange={(e) => setMail(e.target.value)}
        />
      </label>
      <div className="fld">
        <label htmlFor="password">Contraseña</label>
        <div className="eye">
          <input
            id="password"
            type={shown ? "text" : "password"}
            name="password"
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            type="button"
            aria-label={shown ? "Ocultar contraseña" : "Mostrar contraseña"}
            onClick={() => setShown(!shown)}
          >
            {shown ? <EyeOff size={22} aria-hidden="true" /> : <Eye size={22} aria-hidden="true" />}
          </button>
        </div>
      </div>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="go press" aria-busy={busy}>
        {busy ? "Entrando…" : "Entrar"}
      </button>
    </form>
  )
}

function Panel({ totals, left }: { totals: Totals; left: () => void }) {
  const [failed, setFailed] = useState(false)
  const leave = async () => {
    const closed = await post("logout").then(
      (response) => response.ok,
      () => false,
    )
    if (closed) left()
    else setFailed(true)
  }
  return (
    <div className="pcol">
      <div className="sum">
        <span>Pedidos guardados</span>
        <span>{totals.orders}</span>
      </div>
      <Orders />
      <ProductsAdmin expired={left} />
      <StoreSettings />
      <Backup />
      {failed && (
        <p className="err" role="alert">
          No pudimos cerrar la sesión. Vuelve a intentarlo.
        </p>
      )}
      <a className="lnk plan" href="/avance/">
        Ver el plan del MVP
      </a>
      <button type="button" className="lnk" onClick={leave}>
        Cerrar sesión
      </button>
    </div>
  )
}

export function Admin() {
  const [view, setView] = useState<View>("loading")
  const load = useCallback(async () => setView(await read()), [])
  const leave = useCallback(() => setView("login"), [])
  useEffect(() => {
    void load()
  }, [load])
  return (
    <main className="pg w adm">
      <Logo />
      <h1>Administración</h1>
      {view === "loading" && <p role="status">Cargando…</p>}
      {typeof view === "object" && "missing" in view && <p role="alert">{view.missing}</p>}
      {view === "error" && (
        <div className="pcol">
          <p className="err" role="alert">
            No pudimos leer los datos de la tienda.
          </p>
          <button type="button" className="go press" onClick={load}>
            Reintentar
          </button>
        </div>
      )}
      {view === "login" && <Login done={load} />}
      {typeof view === "object" && "products" in view && <Panel totals={view} left={leave} />}
    </main>
  )
}
