"use client"
import { useCallback, useEffect, useState, type FormEvent } from "react"
import { Logo } from "./brand"

type Totals = { products: number; orders: number }
type View = "loading" | "login" | "unavailable" | "error" | Totals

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
    // 404: páginas publicadas sin servidor. 503: servidor sin las variables de administración.
    return response.status === 404 || response.status === 503 ? "unavailable" : "error"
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
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!mail.trim() || !password) return setError("Escribe tu correo y tu contraseña.")
    setBusy(true)
    setError("")
    const status = await post("login", { email: mail, password }).then(
      (response) => response.status,
      () => 0,
    )
    if (status === 200) await done()
    else setError(loginErrors[status] ?? "No pudimos iniciar la sesión. Vuelve a intentarlo.")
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
      <label className="fld">
        <span>Contraseña</span>
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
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
        <span>Productos guardados</span>
        <span>{totals.products}</span>
      </div>
      <div className="sum">
        <span>Pedidos guardados</span>
        <span>{totals.orders}</span>
      </div>
      {failed && (
        <p className="err" role="alert">
          No pudimos cerrar la sesión. Vuelve a intentarlo.
        </p>
      )}
      <button type="button" className="lnk" onClick={leave}>
        Cerrar sesión
      </button>
    </div>
  )
}

export function Admin() {
  const [view, setView] = useState<View>("loading")
  const load = useCallback(async () => setView(await read()), [])
  useEffect(() => {
    void load()
  }, [load])
  return (
    <main className="pg w adm">
      <Logo />
      <h1>Administración</h1>
      {view === "loading" && <p role="status">Cargando…</p>}
      {view === "unavailable" && (
        <p>La administración todavía no está conectada. Los pasos están en el README del proyecto.</p>
      )}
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
      {typeof view === "object" && <Panel totals={view} left={() => setView("login")} />}
    </main>
  )
}
