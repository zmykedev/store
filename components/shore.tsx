import { useEffect, useRef, useState, type RefObject } from "react"
import { money } from "@/lib/store"
import { PACK_PAGE } from "@/lib/pack"
import { deliveryTime } from "@/lib/terms"
import { Logo } from "./brand"
import { BuyBox, SizeGuide, type usePack } from "./pack-buy"
import { Questions } from "./pack-landing"
import type { useShop } from "./shop"
import { useTerms } from "./terms"
import type { Pose, SceneName, Stage } from "./three/shore"
import "./shore.css"

type Pack = ReturnType<typeof usePack>
type Connection = { connection?: { saveData?: boolean } }

/**
 * Dice si hay tarjeta de video. Sin ella, el navegador dibuja el 3D con el procesador y la página se traba.
 * Se revisa una sola vez, antes de descargar three.
 */
let gpu: boolean | undefined
function hasGpu() {
  if (gpu !== undefined) return gpu
  const context = document
    .createElement("canvas")
    .getContext("webgl2", { failIfMajorPerformanceCaveat: true })
  if (!context) return (gpu = false)
  // Chrome puede aceptar el pedido aunque dibuje con el procesador: ahí solo lo delata el nombre.
  const info = context.getExtension("WEBGL_debug_renderer_info")
  const name = String(context.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER))
  context.getExtension("WEBGL_lose_context")?.loseContext()
  return (gpu = !/swiftshader|llvmpipe|softpipe|basic render/i.test(name))
}
/** Dibuja la escena 3D sobre su imagen fija. Sin tarjeta de video, con ahorro de datos o si algo falla, queda la imagen. */
function useScene(canvas: RefObject<HTMLCanvasElement | null>, name: SceneName) {
  const [stage, setStage] = useState<Stage>()
  useEffect(() => {
    const target = canvas.current
    if (!target || (navigator as Connection).connection?.saveData) return
    let active = true
    let made: Stage | undefined
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        near.disconnect()
        if (!hasGpu()) return
        import("./three/shore")
          .then(({ open }) => open(target, name))
          .then((next) => {
            made = next
            if (active) setStage(next)
            else next.close()
          })
          .catch(() => undefined)
      },
      { rootMargin: "300px" },
    )
    near.observe(target)
    return () => {
      active = false
      near.disconnect()
      made?.close()
    }
  }, [canvas, name])
  return stage
}
function Scene({ name, label }: { name: Exclude<SceneName, "giro">; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useScene(canvas, name)
  return (
    <div className={"scene scene-" + name} role="img" aria-label={label}>
      <canvas ref={canvas} />
    </div>
  )
}
export function ShoreHero({ alone, pack }: { alone: boolean; pack: Pack }) {
  return (
    <div className="shore" id="inicio">
      <Scene
        name="orilla"
        label="Ilustración: unas zapatillas de agua negras salen del mar y dejan la huella de su suela en la arena"
      />
      <header className="w head">
        <Logo href="#inicio" />
        {alone ? (
          <nav aria-label="Principal">
            <a href="#zapatilla">La zapatilla</a>
            <a href="#tallas">Tallas</a>
            <a href="#envio">Envío</a>
          </nav>
        ) : (
          <nav aria-label="Principal">
            <a href="#productos">Productos</a>
            <a href="#envio">Envío</a>
            <a href="#preguntas">Preguntas</a>
          </nav>
        )}
      </header>
      <section className="w shore-text">
        <h1>Del agua a&nbsp;la&nbsp;arena, sin sacártelas.</h1>
        <p>
          Zapatillas de agua para playa, río y piscina. 1&nbsp;par por {pack.single} o 3&nbsp;pares por{" "}
          {pack.price}.
        </p>
        <a className="go press" href={alone ? "#comprar" : PACK_PAGE}>
          Elegir mis tallas
        </a>
      </section>
    </div>
  )
}
const poses: { id: Pose; name: string; title: string; text: string }[] = [
  {
    id: "lado",
    name: "De lado",
    title: "Tela de secado rápido.",
    text: "Son livianas y se ponen sin cordones.",
  },
  {
    id: "suela",
    name: "Suela",
    title: "Suela antideslizante.",
    text: "Tiene relieve hexagonal y es delgada.",
  },
  {
    id: "arriba",
    name: "Desde arriba",
    title: "Para hombre y mujer.",
    text: "Hay cinco tallas, de la 36 a la 45.",
  },
]
function Turntable() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useScene(canvas, "giro")
  const [pose, setPose] = useState(poses[0])
  // Al girarla a mano deja de estar en una de las vistas.
  const [turned, setTurned] = useState(false)
  const drag = useRef<{ x: number; y: number } | null>(null)
  const turn = (dx: number, dy: number) => {
    stage?.turn(dx, dy)
    setTurned(true)
  }
  const drop = () => {
    drag.current = null
  }
  return (
    <section id="zapatilla" className="w sec turn">
      <div className="turn-text">
        <h2>Dale vuelta y mira la suela.</h2>
        <div className="turn-views" role="group" aria-label="Vista de la zapatilla">
          {poses.map((p) => (
            <button
              type="button"
              className="size press"
              key={p.id}
              aria-pressed={p === pose && !turned}
              onClick={() => {
                setPose(p)
                setTurned(false)
                stage?.pose(p.id)
              }}
            >
              {p.name}
            </button>
          ))}
        </div>
        <p aria-live="polite">
          <b>{pose.title}</b> {pose.text}
        </p>
      </div>
      <figure>
        <div
          className={"scene scene-" + pose.id}
          role="img"
          aria-label={
            stage
              ? "Modelo 3D de la zapatilla. Gíralo con las flechas del teclado"
              : "Ilustración de la zapatilla: " + pose.name.toLowerCase()
          }
          tabIndex={stage ? 0 : undefined}
          onPointerDown={(e) => {
            if (!stage) return
            drag.current = { x: e.clientX, y: e.clientY }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            const from = drag.current
            if (!from) return
            // Con el dedo solo gira hacia los lados: hacia arriba y abajo se desplaza la página.
            turn(
              (e.clientX - from.x) * 0.011,
              e.pointerType === "mouse" ? (e.clientY - from.y) * 0.008 : 0,
            )
            drag.current = { x: e.clientX, y: e.clientY }
          }}
          onPointerUp={drop}
          onPointerCancel={drop}
          onKeyDown={(e) => {
            const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
              e.key
            ]
            if (!step || !stage) return
            e.preventDefault()
            turn(step[0] * 0.25, step[1] * 0.2)
          }}
        >
          <canvas ref={canvas} />
        </div>
        <figcaption>
          {stage && "Arrastra para girar. "}Modelo ilustrativo, las fotos del producto están más abajo.
        </figcaption>
      </figure>
    </section>
  )
}
function Places() {
  return (
    <section className="sec places">
      <h2 className="w">Piedras, arena caliente, bordes de piscina.</h2>
      <div>
        <figure>
          <Scene name="rio" label="Ilustración: una zapatilla sobre una piedra de río" />
          <figcaption>Río</figcaption>
        </figure>
        <figure>
          <Scene name="playa" label="Ilustración: un par de zapatillas sobre la arena" />
          <figcaption>Playa</figcaption>
        </figure>
        <figure>
          <Scene name="piscina" label="Ilustración: un par de zapatillas al borde de una piscina" />
          <figcaption>Piscina</figcaption>
        </figure>
      </div>
    </section>
  )
}
function Photos() {
  return (
    <section className="w sec shots">
      <h2>Así son en fotos.</h2>
      <div>
        <img
          className="photo"
          src="/images/zapatillas-agua-lado-y-suela.webp"
          width="799"
          height="737"
          loading="lazy"
          alt="Zapatillas de agua negras, una de lado y otra mostrando la suela"
        />
        <img
          className="photo"
          src="/images/zapatillas-agua-suela.webp"
          width="799"
          height="533"
          loading="lazy"
          alt="Suela negra con relieve hexagonal"
        />
        <figure>
          <img
            className="photo"
            src="/images/zapatillas-agua-doblada.webp"
            width="1060"
            height="705"
            loading="lazy"
            alt="Zapatilla de agua doblada por la mitad"
          />
          <figcaption>Flexibles, se doblan por la mitad.</figcaption>
        </figure>
      </div>
    </section>
  )
}
function HowToBuy() {
  const shipping = useTerms()?.shipping
  const varies = shipping && Object.values(shipping.regions).some((price) => price !== shipping.price)
  return (
    <section id="envio" className="w sec how">
      <h2>Pides por WhatsApp y pagas por transferencia.</h2>
      <ol>
        <li>
          <h3>Armas tu pedido aquí</h3>
          <p>Eliges las tallas y escribes tu dirección. No necesitas una cuenta.</p>
        </li>
        <li>
          <h3>Lo envías por WhatsApp</h3>
          <p>
            El mensaje se escribe solo. Por ahí confirmamos tu pedido y te mandamos los datos para
            transferir.
          </p>
        </li>
        <li>
          <h3>{shipping ? `Te llega en ${deliveryTime(shipping)}` : "Lo enviamos a todo Chile"}</h3>
          <p>
            Es un producto importado.{" "}
            {shipping
              ? `El envío cuesta ${varies ? "desde " : ""}${money(
                  Math.min(shipping.price, ...Object.values(shipping.regions)),
                )} a todo Chile${
                  shipping.freeFrom === null ? "" : `, y es gratis desde ${money(shipping.freeFrom)}`
                }.`
              : "Publicaremos el costo y el plazo antes de abrir las ventas."}
          </p>
        </li>
      </ol>
    </section>
  )
}
/** La portada cuando las zapatillas son lo único a la venta. */
export function ShoeStory({ pack, shop }: { pack: Pack; shop: ReturnType<typeof useShop> }) {
  return (
    <>
      <Turntable />
      <Places />
      <Photos />
      <div className="sand">
        <SizeGuide pack={pack} photo={false} />
      </div>
      {/* Los enlaces de otras páginas a los productos llegan a la compra. */}
      <div id="productos">
        <BuyBox pack={pack} shop={shop} bill />
      </div>
      <HowToBuy />
      <Questions price={pack.price} single={pack.single} />
      <section className="prints">
        <Scene name="huellas" label="Ilustración: huellas de la suela hexagonal en la arena" />
        <div className="w">
          <h2>Sal del agua caminando.</h2>
          <a className="go press" href="#comprar">
            Elegir mis tallas
          </a>
        </div>
      </section>
    </>
  )
}
