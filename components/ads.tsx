"use client"
import { useEffect, useRef, useState } from "react"
import { choice, choose, hasPixel, start, type Choice } from "@/lib/pixel"
import { POLICIES } from "@/lib/terms"

/** Aviso de cookies: pide permiso antes de cargar el píxel. Sin píxel configurado, no aparece. */
export function AdsConsent() {
  const [asking, ask] = useState(false)
  const card = useRef<HTMLElement>(null)
  useEffect(() => {
    start()
    ask(hasPixel() && !choice())
  }, [])
  // En pantallas angostas ocupa el borde inferior: el carro y WhatsApp suben lo que mida.
  useEffect(() => {
    if (!asking) return
    const page = document.documentElement.style
    const observer = new ResizeObserver(() =>
      page.setProperty("--aviso", card.current!.offsetHeight + "px"),
    )
    observer.observe(card.current!)
    return () => {
      observer.disconnect()
      page.removeProperty("--aviso")
    }
  }, [asking])
  if (!asking) return null
  const answer = (value: Choice) => {
    choose(value)
    ask(false)
  }
  return (
    <section className="consent" ref={card} aria-labelledby="aviso-cookies">
      <div>
        <h2 id="aviso-cookies">¿Aceptas cookies de anuncios?</h2>
        <p>
          Meta sabrá qué productos ves y pides, para medir nuestros anuncios y mostrarte otros. No recibe
          tu nombre, teléfono ni dirección. <a href={POLICIES + "#privacidad"}>Ver detalles</a>
        </p>
      </div>
      <div className="consent-answers">
        <button type="button" className="press" onClick={() => answer("no")}>
          Rechazar
        </button>
        <button type="button" className="press" onClick={() => answer("si")}>
          Aceptar
        </button>
      </div>
    </section>
  )
}
/** Explica la medición y deja cambiar la respuesta. */
export function AdsPrivacy() {
  const [answer, setAnswer] = useState<Choice | null>(null)
  useEffect(() => setAnswer(choice()), [])
  if (!hasPixel()) return null
  const next: Choice = answer === "si" ? "no" : "si"
  return (
    <>
      <h3>Cookies de anuncios</h3>
      <p>
        Si las aceptas, el píxel de Meta (Facebook e Instagram) usa cookies y le informa qué páginas y
        productos ves, y el monto de tu pedido. Sirve para saber qué anuncios funcionan y mostrarte
        otros. No le enviamos tu nombre, teléfono ni dirección.
      </p>
      <p role="status">{answer === "si" ? "Ahora están aceptadas." : "Ahora no están aceptadas."}</p>
      <button
        type="button"
        className="lnk"
        onClick={() => {
          choose(next)
          setAnswer(next)
        }}
      >
        {answer === "si" ? "Rechazar cookies" : "Aceptar cookies"}
      </button>
    </>
  )
}
