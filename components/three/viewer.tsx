import { Canvas, useThree } from "@react-three/fiber"
import { DoubleSide, type BufferGeometry } from "three"
import { useEffect, useMemo, useRef, useState } from "react"
import { Minus, Plus, RotateCcw, RotateCw } from "lucide-react"
import { type Product, imageOf } from "@/lib/store"
import { pattern } from "./pattern"
import { paint } from "./software"
type SceneProps = { meshes: BufferGeometry[]; src: string; angle: number; zoom: number }
function Model({ meshes, angle, zoom }: SceneProps) {
  const viewport = useThree((s) => s.viewport)
  const scale = Math.min(viewport.width, viewport.height) * 0.3 * zoom
  return (
    <>
      <ambientLight intensity={1.42} />
      <directionalLight position={[-4, 5, 5]} intensity={2.2} />
      <directionalLight position={[4, 2, -2]} intensity={1.5} />
      <group scale={scale} rotation={[0.14, angle, 0]}>
        {meshes.map((mesh, i) => (
          <mesh key={i} geometry={mesh}>
            <meshStandardMaterial
              side={DoubleSide}
              color={mesh.userData.color ?? "#80958b"}
              roughness={0.67}
              metalness={0.12}
            />
          </mesh>
        ))}
      </group>
    </>
  )
}
function Software({ meshes, src, angle, zoom }: SceneProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [pixels, set] = useState<ImageData>()
  useEffect(() => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement("canvas")
      canvas.width = image.width
      canvas.height = image.height
      const ctx = canvas.getContext("2d")!
      ctx.drawImage(image, 0, 0)
      set(ctx.getImageData(0, 0, image.width, image.height))
    }
    image.src = src
    return () => {
      image.onload = null
    }
  }, [src])
  useEffect(() => {
    if (!pixels) return
    const frame = requestAnimationFrame(() => {
      const context = ref.current?.getContext("2d")
      if (!context) return
      const output = context.createImageData(600, 600)
      paint(output, pixels, meshes, angle, zoom)
      context.putImageData(output, 0, 0)
    })
    return () => cancelAnimationFrame(frame)
  }, [pixels, angle, zoom, meshes])
  return <canvas className="cpu" ref={ref} width={600} height={600} />
}
function supportsWebGL() {
  const canvas = document.createElement("canvas")
  const context = canvas.getContext("webgl2")
  context?.getExtension("WEBGL_lose_context")?.loseContext()
  return !!context
}
export default function Viewer({ product }: { product: Product }) {
  const [gpu] = useState(supportsWebGL)
  const [angle, turn] = useState(-0.16)
  const [zoom, setZoom] = useState(1)
  const drag = useRef<{ x: number; angle: number } | null>(null)
  const meshes = useMemo(() => pattern(product), [product])
  useEffect(() => () => meshes.forEach((m) => m.dispose()), [meshes])
  const props = { meshes, angle, zoom, src: imageOf(product) }
  return (
    <div className="viewer">
      <div
        className="stage"
        role="slider"
        aria-label="Girar producto"
        tabIndex={0}
        aria-valuenow={Math.round(((((angle * 180) / Math.PI) % 360) + 360) % 360)}
        aria-valuemin={0}
        aria-valuemax={360}
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, angle }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (drag.current) turn(drag.current.angle + (e.clientX - drag.current.x) * 0.015)
        }}
        onLostPointerCapture={() => {
          drag.current = null
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault()
            turn((a) => a + ((e.key === "ArrowRight" ? 1 : -1) * Math.PI) / 8)
          }
        }}
      >
        {gpu ? (
          <Canvas
            orthographic
            camera={{ position: [0, 0, 7], zoom: 115, near: 0.01, far: 40 }}
            dpr={[1, 1.7]}
            frameloop="demand"
            gl={{ antialias: true, alpha: true }}
            fallback={<Software {...props} />}
          >
            <Model {...props} />
          </Canvas>
        ) : (
          <Software {...props} />
        )}
      </div>
      <div className="viewer-bar">
        <p>Arrastra para girar · Modelo ilustrativo</p>
        <div className="viewer-tools">
          <button aria-label="Girar a la izquierda" onClick={() => turn((a) => a - Math.PI / 4)}>
            <RotateCcw />
          </button>
          <button aria-label="Ver lado opuesto" onClick={() => turn((a) => a + Math.PI)}>
            180°
          </button>
          <button aria-label="Girar a la derecha" onClick={() => turn((a) => a + Math.PI / 4)}>
            <RotateCw />
          </button>
          <button aria-label="Alejar" disabled={zoom <= 0.81} onClick={() => setZoom((v) => v - 0.2)}>
            <Minus />
          </button>
          <button aria-label="Acercar" disabled={zoom >= 1.59} onClick={() => setZoom((v) => v + 0.2)}>
            <Plus />
          </button>
        </div>
      </div>
    </div>
  )
}
