"use client"
import { useEffect } from "react"
import { Logo } from "@/components/brand"
/** Si una página falla en el navegador, se ve esto en vez de una pantalla en blanco. */
export default function Failure({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error])
  return (
    <div className="pg">
      <header className="w head">
        <Logo />
      </header>
      <main className="w lost">
        <h1>Algo falló en esta página</h1>
        <p role="alert">Tu carro sigue guardado. Prueba de nuevo.</p>
        <button type="button" className="go press" onClick={reset}>
          Reintentar
        </button>
      </main>
    </div>
  )
}
