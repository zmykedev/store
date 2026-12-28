"use client"
import { useEffect, useState } from "react"
import { choice, choose, hasPixel, start, type Choice } from "@/lib/pixel"
import { POLICIES } from "@/lib/terms"

/** Pide permiso para medir los anuncios. Sin píxel configurado, no aparece. */
export function AdsConsent() {
  const [asking, ask] = useState(false)
  useEffect(() => {
    start()
    ask(hasPixel() && !choice())
  }, [])
  if (!asking) return null
  const answer = (value: Choice) => {
    choose(value)
    ask(false)
  }
  return (
    <section className="consent" aria-label="Medición de anuncios">
      <p>
        ¿Nos dejas medir qué anuncios funcionan? Meta sabrá qué productos ves y pides, pero no tu nombre,
        teléfono ni dirección. <a href={POLICIES + "#privacidad"}>Privacidad</a>
      </p>
      <div>
        <button type="button" className="press" onClick={() => answer("no")}>
          No permitir
        </button>
        <button type="button" className="press" onClick={() => answer("si")}>
          Permitir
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
      <h3>Medición de anuncios</h3>
      <p>
        Si lo permites, el píxel de Meta (Facebook e Instagram) usa cookies y le informa qué páginas y
        productos ves, y el monto de tu pedido. Sirve para saber qué anuncios funcionan y mostrarte
        otros. No le enviamos tu nombre, teléfono ni dirección.
      </p>
      <p role="status">{answer === "si" ? "Ahora está permitida." : "Ahora no está permitida."}</p>
      <button
        type="button"
        className="lnk"
        onClick={() => {
          choose(next)
          setAnswer(next)
        }}
      >
        {answer === "si" ? "Dejar de permitirla" : "Permitirla"}
      </button>
    </>
  )
}
