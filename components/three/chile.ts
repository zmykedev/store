import {
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  Fog,
  BufferGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  RingGeometry,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  ShadowMaterial,
  Vector3,
  Vector4,
  WebGLRenderer,
  type Texture,
} from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { capitals, type RegionId } from "@/lib/chile"

/** `pais` es la portada; `region`, el acercamiento a una región; `caja`, los pasos de la compra. */
export type ChileScene = "pais" | "region" | "caja"
export type ChileStage = {
  /** Lleva el paquete a una región, o la caja a un paso de la compra. */
  go: (to: string) => void
  close: () => void
}
type Built = {
  scene: Scene
  camera: PerspectiveCamera
  /** Ajusta la cámara al tamaño. Devuelve true si falta otro cuadro. */
  frame: (width: number, height: number, now: number) => boolean
  sea?: ShaderMaterial
  go?: ChileStage["go"]
}
type Kit = {
  renderer: WebGLRenderer
  light: Texture
  color: Texture
  coast: Texture
  land: BufferGeometry
  ground: (x: number, z: number) => number
  pieces: Record<string, Group>
  small: boolean
}

/* ---- El mapa ----
 * Proyección sinusoidal con centro en 71° oeste. Las imágenes las crea modelos/relieve.py, y estos números
 * salen de ahí: esquina en kilómetros, kilómetros por punto y tamaño. Una unidad de la escena son 100 km. */
const MAP = { x: -399.2504579031391, y: 1906.6464461597698, km: 2, width: 423, height: 2175 }
const EARTH = 6371
const MIDDLE = (MAP.y + (MAP.height * MAP.km) / 2) / 100
/** Altura de la cumbre más alta, exagerada para que se note. */
const PEAK = 0.62
const INK = "#12363a"
const LIME = "#d8f76a"
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches
const place = (lon: number, lat: number) => {
  const north = (lat * Math.PI) / 180
  return [
    (((lon + 71) * Math.PI) / 180) * EARTH * (Math.cos(north) / 100),
    (-north * EARTH) / 100 - MIDDLE,
  ] as const
}
async function image(name: string) {
  const response = await fetch(`/modelos/${name}.webp`)
  if (!response.ok) throw new Error(name)
  const bitmap = await createImageBitmap(await response.blob())
  const canvas = document.createElement("canvas")
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const context = canvas.getContext("2d", { willReadFrequently: true })!
  context.drawImage(bitmap, 0, 0)
  bitmap.close()
  return { canvas, context }
}
function texture(canvas: HTMLCanvasElement) {
  const made = new CanvasTexture(canvas)
  made.flipY = false
  made.anisotropy = 8
  return made
}
/** El terreno, solo donde hay tierra. En pantallas chicas usa la mitad de los puntos. */
function terrain(pixels: Uint8ClampedArray, step: number) {
  const { width, height, km } = MAP
  const isLand = (i: number, j: number) =>
    i >= 0 && j >= 0 && i < width && j < height && pixels[(j * width + i) * 4 + 1] > 127
  const rise = (i: number, j: number) => {
    const x = Math.max(0, Math.min(width - 1, i))
    const y = Math.max(0, Math.min(height - 1, j))
    return (pixels[(y * width + x) * 4] / 255) ** 2 * PEAK
  }
  const position: number[] = []
  const uv: number[] = []
  const index: number[] = []
  const known = new Map<number, number>()
  const vertex = (i: number, j: number) => {
    const key = j * width + i
    const old = known.get(key)
    if (old !== undefined) return old
    const next = position.length / 3
    known.set(key, next)
    position.push(
      (MAP.x + (i + 0.5) * km) / 100,
      isLand(i, j) ? rise(i, j) + 0.07 : -0.06,
      (MAP.y + (j + 0.5) * km) / 100 - MIDDLE,
    )
    uv.push((i + 0.5) / width, (j + 0.5) / height)
    return next
  }
  for (let j = 0; j + step < height; j += step)
    for (let i = 0; i + step < width; i += step) {
      if (![0, step].some((dy) => isLand(i, j + dy) || isLand(i + step, j + dy))) continue
      const a = vertex(i, j)
      const b = vertex(i + step, j)
      const c = vertex(i, j + step)
      index.push(a, c, b, b, c, vertex(i + step, j + step))
    }
  const land = new BufferGeometry()
  land.setAttribute("position", new Float32BufferAttribute(position, 3))
  land.setAttribute("uv", new Float32BufferAttribute(uv, 2))
  land.setIndex(index)
  land.computeVertexNormals()
  const ground = (x: number, z: number) =>
    rise(Math.round((x * 100 - MAP.x) / km), Math.round(((z + MIDDLE) * 100 - MAP.y) / km)) + 0.07
  return { land, ground }
}
/** Las piezas hechas con Sculta (modelos/envios.sculta), agrupadas por la primera parte de su nombre. */
async function loadPieces() {
  const { scene } = await new GLTFLoader().loadAsync("/modelos/envios.glb")
  scene.updateMatrixWorld(true)
  const pieces: Record<string, Group> = {}
  scene.traverse((part) => {
    if (!(part instanceof Mesh)) return
    const mesh = new Mesh(part.geometry.clone().applyMatrix4(part.matrixWorld), part.material)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.material.envMapIntensity = 0.55
    const name = (part.name || part.parent!.name).split(/[_.]/)[0]
    pieces[name] ??= new Group()
    pieces[name].add(mesh)
  })
  return pieces
}
async function prepare(): Promise<Kit> {
  const [color, heights, coast, pieces] = await Promise.all([
    image("chile-color"),
    image("chile-alturas"),
    image("chile-costa"),
    loadPieces(),
  ])
  const renderer = new WebGLRenderer({ antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.setClearColor(INK)
  renderer.toneMapping = NeutralToneMapping
  // Si el equipo suelta la tarjeta de video, vuelven las imágenes fijas.
  renderer.domElement.addEventListener("webglcontextlost", () => {
    for (const { canvas } of views) delete canvas.dataset.ready
    views.clear()
  })
  const colors = texture(color.canvas)
  colors.colorSpace = SRGBColorSpace
  const small = Math.min(innerWidth, screen.width) < 700
  const { data } = heights.context.getImageData(0, 0, MAP.width, MAP.height)
  return {
    renderer,
    light: new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture,
    color: colors,
    coast: texture(coast.canvas),
    pieces,
    small,
    ...terrain(data, small ? 2 : 1),
  }
}

/* ---- El mar: líneas que siguen la costa ---- */
const seaVertex = `varying vec2 p;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.);
  p = world.xz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`
const seaFragment = `uniform sampler2D coast;
uniform vec4 box;
uniform float time;
uniform vec3 eye;
varying vec2 p;
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 u = (p - box.xy) / box.zw;
  bool outside = u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.;
  float km = (outside ? 1. : texture2D(coast, u).r) * 350. + (noise(p * 1.6) - .5) * 10.;
  vec3 deep = vec3(.071, .212, .227);
  vec3 c = mix(vec3(.20, .52, .51), vec3(.09, .29, .305), smoothstep(0., 60., km));
  c = mix(c, deep, smoothstep(40., 280., km));
  float lines = 0.;
  for (int i = 0; i < 5; i++) {
    float k = float(i);
    float at = 16. + k * k * 9. + k * 26. + sin(time * .35 + k) * 2.5;
    lines += (1. - smoothstep(0., fwidth(km) * 1.1 + .35, abs(km - at))) * (.34 - k * .055);
  }
  c += lines * vec3(.55, .85, .80);
  c += (noise(p * 7. + vec2(time * .12, time * .05)) - .5) * .018;
  gl_FragColor = vec4(mix(c, deep, smoothstep(20., 46., distance(p, eye.xz))), 1.);
}`

/* ---- Escenas ---- */
/** Dónde va cada figura: pieza, longitud, latitud, tamaño, giro y altura. */
const figures: [string, number, number, number, number?, number?][] = [
  ["cactus", -69.55, -19.35, 0.62, 0.4],
  ["cactus", -69.2, -19.75, 0.44, 1.7],
  ["cactus", -69.35, -22, 0.5, 2.4],
  ["cactus", -69, -22.35, 0.36, 0.9],
  ["obs", -70.35, -29, 0.5, 2.6],
  ["obs", -70.15, -24.75, 0.34, 2.2],
  ["cerro", -71.75, -33.35, 0.62, -1.45, -0.05],
  ["araucaria", -71.75, -38, 0.5],
  ["araucaria", -72.15, -38.25, 0.4, 2],
  ["araucaria", -71.7, -38.55, 0.44, 1],
  ["araucaria", -72.2, -37.65, 0.34, 3],
  ["palafito", -73.85, -42.55, 0.5, -1.25, -0.09],
  ["palafito", -73.9, -43.05, 0.38, -1, -0.08],
  ["faro", -70.35, -53.35, 0.62],
]
function shadows(sun: DirectionalLight, reach: number, far: number) {
  Object.assign(sun.shadow.camera, {
    left: -reach,
    right: reach,
    top: reach,
    bottom: -reach,
    near: 1,
    far,
  })
  sun.castShadow = true
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.02
  sun.shadow.radius = 3
}
/** El suelo solo recibe sombras: el color lo pone lo que tiene debajo. */
function shade(color: string, opacity: number) {
  const plane = new Mesh(new PlaneGeometry(120, 120), new ShadowMaterial({ color, opacity }))
  plane.rotation.x = -Math.PI / 2
  plane.receiveShadow = true
  return plane
}
function country(kit: Kit, reach: number) {
  const scene = new Scene()
  scene.environment = kit.light
  scene.environmentIntensity = 0.55
  scene.fog = new Fog(INK, 30, 64)
  const sun = new DirectionalLight("#fff0d8", 3.1)
  sun.shadow.mapSize.set(2048, 2048)
  shadows(sun, reach, 50)
  const land = new Mesh(
    kit.land,
    new MeshStandardMaterial({ map: kit.color, roughness: 0.95, envMapIntensity: 0.6 }),
  )
  land.castShadow = land.receiveShadow = true
  // chile-costa.webp cubre 350 km más que el mapa hacia cada lado.
  const pad = 3.5
  const sea = new ShaderMaterial({
    uniforms: {
      coast: { value: kit.coast },
      box: {
        value: new Vector4(
          MAP.x / 100 - pad,
          MAP.y / 100 - MIDDLE - pad,
          (MAP.width * MAP.km) / 100 + 2 * pad,
          (MAP.height * MAP.km) / 100 + 2 * pad,
        ),
      },
      time: { value: 0 },
      eye: { value: new Vector3() },
    },
    vertexShader: seaVertex,
    fragmentShader: seaFragment,
    toneMapped: false,
  })
  const water = new Mesh(new PlaneGeometry(200, 200), sea)
  water.rotation.x = -Math.PI / 2
  const dark = shade("#02100f", 0.34)
  dark.position.y = 0.012
  scene.add(sun, sun.target, land, water, dark)

  for (const [name, lon, lat, size, turn = 0, up = 0] of figures) {
    const figure = kit.pieces[name].clone()
    const [x, z] = place(lon, lat)
    figure.position.set(x, kit.ground(x, z) + up, z)
    figure.scale.setScalar(size)
    figure.rotation.y = turn
    scene.add(figure)
  }
  const lime = new MeshBasicMaterial({ color: LIME, toneMapped: false })
  const dot = new CylinderGeometry(0.045, 0.045, 0.03, 20)
  const spots = {} as Record<RegionId, Vector3>
  for (const [id, [lon, lat]] of Object.entries(capitals) as [RegionId, readonly [number, number]][]) {
    const [x, z] = place(lon, lat)
    spots[id] = new Vector3(x, kit.ground(x, z), z)
    const mark = new Mesh(dot, lime)
    mark.position.copy(spots[id])
    mark.position.y += 0.02
    scene.add(mark)
  }
  const parcel = kit.pieces.caja.clone()
  const glow = new MeshBasicMaterial({
    color: LIME,
    transparent: true,
    toneMapped: false,
    depthWrite: false,
  })
  const ring = new Mesh(new RingGeometry(0.5, 0.56, 64), glow)
  ring.rotation.x = -Math.PI / 2
  scene.add(parcel, ring)

  /** Pone el paquete en un salto de `from` a `to`; `f` va de 0 a 1. */
  const hop = (from: Vector3, to: Vector3, f: number, time: number) => {
    const far = from.distanceTo(to)
    const arc = Math.sin(Math.PI * f)
    parcel.position.lerpVectors(from, to, f)
    parcel.position.y += 0.26 + arc * Math.min(2.6, 0.5 + far * 0.22) + Math.sin(time * 1.6) * 0.05
    parcel.rotation.set(
      arc * 0.18,
      -0.28 + (far > 0.01 ? f * Math.PI * 2 : 0) + Math.sin(time * 0.5) * 0.08,
      0,
    )
    const end = f > 0.5 ? to : from
    const pulse = (time * 0.6) % 1
    ring.position.set(end.x, end.y + 0.1, end.z)
    ring.scale.setScalar(0.7 + pulse * 0.7)
    glow.opacity = (1 - pulse) * 0.9 * Math.abs(1 - 2 * f)
  }
  const shine = (x: number, y: number, z: number) => {
    sun.target.position.set(x, y, z)
    sun.position.set(x - 9, y + 11, z - 7)
  }
  return { scene, sea, spots, parcel, hop, shine }
}
const clamp = (n: number) => Math.min(1, Math.max(0, n))
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)

const route: RegionId[] = [
  "arica",
  "antofagasta",
  "coquimbo",
  "metropolitana",
  "araucania",
  "loslagos",
  "aysen",
  "magallanes",
]
/** Segundos que el paquete pasa entre una parada y la siguiente. */
const LAP = 4.2

const builders: Record<ChileScene, (kit: Kit) => Built> = {
  pais(kit) {
    const { scene, sea, spots, parcel, hop, shine } = country(kit, 15)
    const camera = new PerspectiveCamera(30, 1, 0.1, 120)
    shine(-1, 0, 2)
    return {
      scene,
      sea,
      camera,
      frame(width, height, now) {
        const calm = still()
        const time = calm ? 0 : now / 1000
        const wide = width > height
        const [x, y, z] = wide ? [-15.2, 11.6, 20] : [-9.5, 17, 23.6]
        camera.fov = wide ? 33 : 34
        camera.position.set(x + Math.sin(time * 0.12) * 0.5, y, z + Math.cos(time * 0.1) * 0.4)
        if (wide) camera.lookAt(2.2, 0, 5.2)
        else camera.lookAt(1.1, 0, 3.2)
        if (wide) camera.setViewOffset(width, height, -width * 0.035, -height * 0.05, width, height)
        else camera.setViewOffset(width, height, width * 0.02, height * 0.03, width, height)
        const stop = calm ? 4 : Math.floor(time / LAP + 3) % route.length
        const part = calm ? 0 : (time / LAP) % 1
        // Al llegar al sur se achica, y vuelve a aparecer en el norte.
        const last = stop === route.length - 1
        hop(
          spots[route[stop]],
          spots[route[(stop + 1) % route.length]],
          last ? 0 : ease(clamp((part - 0.35) / 0.65)),
          time,
        )
        const size = last ? 1 - ease(clamp((part - 0.6) / 0.4)) : stop ? 1 : ease(clamp(part / 0.3))
        parcel.scale.setScalar(Math.max(0.001, 1.2 * size))
        return !calm
      },
    }
  },
  region(kit) {
    const { scene, sea, spots, parcel, hop, shine } = country(kit, 9)
    const camera = new PerspectiveCamera(30, 1, 0.1, 120)
    parcel.scale.setScalar(0.62)
    let from: RegionId = "metropolitana"
    let to: RegionId = from
    let start = -Infinity
    const at = new Vector3()
    return {
      scene,
      sea,
      camera,
      go(id) {
        if (!(id in spots) || id === to) return
        from = to
        to = id as RegionId
        start = performance.now()
      },
      frame(width, height, now) {
        const calm = still()
        const time = calm ? 0 : now / 1000
        const far = spots[from].distanceTo(spots[to])
        const part = calm ? 1 : Math.min(1, (now - start) / (1100 + far * 55))
        const f = ease(part)
        const lift = Math.sin(Math.PI * f) * Math.min(7, far * 0.35)
        const wide = width > height * 1.2
        const zoom = wide ? 1 : 1.18
        at.lerpVectors(spots[from], spots[to], f)
        at.y = 0.2
        camera.position.set(
          at.x - 5.2 * zoom - lift * 0.3,
          4.3 * zoom + lift,
          at.z + 5.4 * zoom + lift * 0.5,
        )
        camera.lookAt(at)
        // En el computador el texto ocupa la izquierda: el paquete queda a la derecha.
        if (wide) camera.setViewOffset(width, height, -width * 0.14, 0, width, height)
        else camera.setViewOffset(width, height, 0, height * 0.02, width, height)
        hop(spots[from], spots[to], f, time)
        shine(at.x, at.y, at.z)
        return !calm || part < 1
      },
    }
  },
  caja(kit) {
    const scene = new Scene()
    scene.background = new Color("#edf2ef")
    scene.environment = kit.light
    scene.environmentIntensity = 0.8
    const sun = new DirectionalLight("#fff3df", 2.8)
    sun.position.set(-3, 5, 3)
    sun.shadow.mapSize.set(1024, 1024)
    shadows(sun, 3, 14)
    const open = kit.pieces.abierta.clone()
    const shut = kit.pieces.caja.clone()
    scene.add(sun, shade("#0b2a2d", 0.2), open, shut)
    const camera = new PerspectiveCamera(26, 1, 0.1, 60)
    let step = "1"
    let start = -Infinity
    return {
      scene,
      camera,
      go(next) {
        if (next === step) return
        step = next
        start = performance.now()
      },
      frame(width, height, now) {
        const part = still() ? 1 : Math.min(1, (now - start) / 700)
        const left = 1 - ease(part)
        open.visible = step === "1"
        shut.visible = !open.visible
        const box = open.visible ? open : shut
        box.rotation.y = 0.42 - left * 0.7 + (step === "3" ? 0.35 : 0)
        box.position.y = left * 0.5
        camera.position.set(-1.2, 3, width > height ? 6.2 : 7)
        camera.lookAt(0, 0.5, 0)
        return part < 1
      },
    }
  },
}

/* ---- Dibujo ---- */
type View = Built & { canvas: HTMLCanvasElement; seen: boolean; dirty: boolean }
const views = new Set<View>()
let kit: Promise<Kit> | undefined
let running = false
let last = 0

/** Una sola tarjeta de video para todas las escenas: se dibuja aparte y se copia a cada lienzo. */
function draw({ renderer, small }: Kit, view: View, now: number) {
  const { canvas, scene, camera, sea } = view
  const { clientWidth: width, clientHeight: height } = canvas
  if (!width || !height) return
  const ratio = Math.min(devicePixelRatio, small ? 2 : 1.5, 2600 / width)
  const w = Math.round(width * ratio)
  const h = Math.round(height * ratio)
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h })
  view.dirty = view.frame(width, height, now)
  camera.aspect = width / height
  camera.updateProjectionMatrix()
  if (sea) {
    sea.uniforms.time.value = still() ? 0 : now / 1000
    sea.uniforms.eye.value.copy(camera.position)
  }
  renderer.setSize(w, h, false)
  renderer.render(scene, camera)
  canvas.getContext("2d")!.drawImage(renderer.domElement, 0, 0)
  canvas.dataset.ready = ""
}
function wake() {
  if (running) return
  running = true
  requestAnimationFrame(loop)
}
async function loop(now: number) {
  const ready = await kit!
  // Unos 30 cuadros por segundo bastan y cuidan la batería.
  const tick = now - last > 30
  if (tick) last = now
  let more = false
  for (const view of views) {
    if (!view.seen) continue
    if (tick && view.dirty) draw(ready, view, performance.now())
    more ||= view.dirty
  }
  running = more && !document.hidden
  if (running) requestAnimationFrame(loop)
}
/** Empieza a dibujar una escena en el lienzo. Falla si el equipo no puede mostrar 3D. */
export async function open(canvas: HTMLCanvasElement, name: ChileScene): Promise<ChileStage> {
  kit ??= prepare()
  const view: View = { ...builders[name](await kit), canvas, seen: false, dirty: true }
  views.add(view)
  const touch = () => {
    view.dirty = true
    wake()
  }
  const size = new ResizeObserver(touch)
  size.observe(canvas)
  const sight = new IntersectionObserver(
    ([entry]) => {
      view.seen = entry.isIntersecting
      wake()
    },
    { rootMargin: "100px" },
  )
  sight.observe(canvas)
  document.addEventListener("visibilitychange", wake)
  return {
    go(to) {
      view.go?.(to)
      touch()
    },
    close() {
      views.delete(view)
      size.disconnect()
      sight.disconnect()
      document.removeEventListener("visibilitychange", wake)
    },
  }
}
