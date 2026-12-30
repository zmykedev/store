import { readFileSync } from "node:fs"
import sharp from "sharp"
import { beforeEach, expect, it, vi } from "vitest"
import type { PerspectiveCamera, Scene } from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { capitals } from "@/lib/chile"

// Lo único falso es la tarjeta de video: el mapa, las alturas y las piezas son los archivos reales.
const { render, lost } = vi.hoisted(() => ({
  render: vi.fn<(scene: Scene, camera: PerspectiveCamera) => void>(),
  lost: { now: () => {} },
}))
vi.mock("three", async (original) => ({
  ...(await original<typeof import("three")>()),
  WebGLRenderer: class {
    shadowMap = {}
    domElement = { addEventListener: (_: string, run: () => void) => (lost.now = run) }
    setClearColor() {}
    setSize() {}
    render = render
  },
  PMREMGenerator: class {
    fromScene = () => ({ texture: null })
  },
}))
const bytes = (path: string) => readFileSync("public" + path)
let calm = true
let frames: FrameRequestCallback[] = []
let now = 0
/** Avanza el reloj y dibuja un cuadro. */
async function frame(ms = 40) {
  now += ms
  const due = frames
  frames = []
  for (const run of due) await run(now)
}
beforeEach(() => {
  vi.resetModules()
  render.mockClear()
  calm = true
  frames = []
  now = 1000
  vi.spyOn(performance, "now").mockImplementation(() => now)
  vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => frames.push(run))
  vi.stubGlobal("matchMedia", () => ({ matches: calm }))
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(private seen: (entries: object[]) => void) {}
      observe() {
        this.seen([{ isIntersecting: true }])
      }
      disconnect() {}
    },
  )
  vi.mocked(fetch).mockImplementation(async (url) => new Response(new Uint8Array(bytes(String(url)))))
  vi.stubGlobal("createImageBitmap", async (blob: Blob) => {
    const { data, info } = await sharp(Buffer.from(await blob.arrayBuffer()))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    return { width: info.width, height: info.height, data, close() {} }
  })
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => {
    let data: Uint8ClampedArray
    return {
      drawImage: (from: { data: Buffer }) => {
        data = new Uint8ClampedArray(from.data ?? [])
      },
      getImageData: () => ({ data }),
    }
  }) as never)
  vi.spyOn(GLTFLoader.prototype, "loadAsync").mockImplementation(async (url) => {
    const file = new Uint8Array(bytes(url))
    return new GLTFLoader().parseAsync(file.buffer, "")
  })
})
function canvas(width: number, height: number) {
  const made = document.createElement("canvas")
  Object.defineProperties(made, { clientWidth: { value: width }, clientHeight: { value: height } })
  return made
}
const open = async (target: HTMLCanvasElement, name: "pais" | "region" | "caja") =>
  (await import("@/components/three/chile")).open(target, name)
const camera = () => render.mock.lastCall![1]
/** Las piezas de una escena que se ven. */
const shown = () => render.mock.lastCall![0].children.filter((part) => part.visible)

it("cada región del mapa está sobre tierra", async () => {
  const { data, info } = await sharp(bytes("/modelos/chile-alturas.webp"))
    .raw()
    .toBuffer({ resolveWithObject: true })
  // Los mismos números que components/three/chile.ts.
  const sea = Object.entries(capitals).filter(([, [lon, lat]]) => {
    const north = (lat * Math.PI) / 180
    const x = (((lon + 71) * Math.PI) / 180) * 6371 * Math.cos(north)
    const i = Math.round((x + 399.25) / 2)
    const j = Math.round((-north * 6371 - 1906.65) / 2)
    return data[(j * info.width + i) * info.channels + 1] <= 127
  })
  expect(sea).toEqual([])
})
it("con movimiento reducido dibuja el país una vez y se detiene", async () => {
  const target = canvas(1440, 880)
  const stage = await open(target, "pais")
  expect(target).not.toHaveAttribute("data-ready")
  await frame()
  expect(render).toHaveBeenCalledOnce()
  expect(target).toHaveAttribute("data-ready")
  await frame()
  expect(render).toHaveBeenCalledOnce()
  stage.close()
})
it("con movimiento sigue dibujando mientras está a la vista", async () => {
  calm = false
  const stage = await open(canvas(390, 460), "pais")
  for (let i = 0; i < 12; i++) await frame(4000)
  expect(render).toHaveBeenCalledTimes(12)
  stage.close()
  await frame()
  await frame()
  expect(render).toHaveBeenCalledTimes(12)
})
it("la cámara viaja a la región elegida y se queda ahí", async () => {
  calm = false
  const stage = await open(canvas(1440, 900), "region")
  await frame()
  const start = camera().position.clone()
  stage.go("desconocida")
  await frame()
  expect(camera().position.z).toBeCloseTo(start.z)
  stage.go("magallanes")
  await frame(600)
  const half = camera().position.clone()
  // Sube en el camino y avanza hacia el sur, que en la escena es z positivo.
  expect(half.y).toBeGreaterThan(start.y)
  await frame(9000)
  const end = camera().position.clone()
  expect(end.y).toBeCloseTo(start.y)
  expect(end.z - start.z).toBeCloseTo(((53 - 33.5) * Math.PI * 63.71) / 180, 1)
  await frame(9000)
  expect(camera().position.z).toBeCloseTo(end.z)
  stage.close()
})
it("la caja está abierta en el primer paso y cerrada en los demás", async () => {
  const stage = await open(canvas(600, 480), "caja")
  await frame()
  const before = shown()
  stage.go("2")
  await frame()
  const after = shown()
  expect(after).toHaveLength(before.length)
  expect(after).not.toEqual(before)
  stage.go("1")
  await frame()
  expect(shown()).toEqual(before)
  stage.close()
})
it("si el equipo suelta la tarjeta de video, vuelve la imagen fija", async () => {
  const target = canvas(600, 480)
  await open(target, "caja")
  await frame()
  expect(target).toHaveAttribute("data-ready")
  lost.now()
  expect(target).not.toHaveAttribute("data-ready")
})
