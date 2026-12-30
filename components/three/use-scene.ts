import { useEffect, useState, type RefObject } from "react"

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
/**
 * Dibuja una escena 3D sobre su imagen fija. Sin tarjeta de video, con ahorro de datos o si algo falla, queda
 * la imagen. `open` descarga y abre la escena; debe ser siempre la misma función.
 */
export function useScene<S extends { close: () => void }>(
  canvas: RefObject<HTMLCanvasElement | null>,
  open: (canvas: HTMLCanvasElement) => Promise<S>,
) {
  const [stage, setStage] = useState<S>()
  useEffect(() => {
    const target = canvas.current
    if (!target || (navigator as Connection).connection?.saveData) return
    let active = true
    let made: S | undefined
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        near.disconnect()
        if (!hasGpu()) return
        open(target)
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
  }, [canvas, open])
  return stage
}
