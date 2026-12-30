import {
  BoxGeometry,
  BufferAttribute,
  Box3,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  NoToneMapping,
  OrthographicCamera,
  PCFShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  ShadowMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
  type Object3D,
  type Texture,
} from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"

export type Pose = "lado" | "suela" | "arriba"
export type SceneName = "orilla" | "giro" | "rio" | "playa" | "piscina" | "huellas"
export type Stage = {
  /** Gira a una de las vistas. */
  pose: (pose: Pose) => void
  /** Gira lo que se arrastró, en radianes. */
  turn: (x: number, y: number) => void
  close: () => void
}
type Draw = (width: number, height: number) => boolean | void
type Built = {
  scene: Scene
  camera: PerspectiveCamera
  /** Ajusta la cámara al tamaño. Devuelve true si falta otro cuadro. */
  frame: Draw
  /** El agua se mueve: se redibuja mientras está a la vista. */
  alive?: boolean
  pose?: Stage["pose"]
  turn?: Stage["turn"]
}
type Kit = {
  renderer: WebGLRenderer
  light: Texture
  shoe: Group
  places: Record<string, Mesh[]>
  sole: Texture
}
/** Segundo del oleaje que se ve en las imágenes fijas y con movimiento reducido. */
const CALM = 1.4
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches

/* ---- Materiales ---- */
/** Tela: celdas hexagonales con un hilo más oscuro entre ellas. */
function fabric() {
  const canvas = document.createElement("canvas")
  canvas.width = 256
  canvas.height = 444
  const g = canvas.getContext("2d")!
  g.fillStyle = "#7c7c7c"
  g.fillRect(0, 0, canvas.width, canvas.height)
  const r = 128 / Math.sqrt(3)
  for (let row = -1; row < 5; row++)
    for (let column = -1; column < 4; column++) {
      const x = column * 128 + (row % 2 ? 64 : 0)
      const y = row * 111
      const shade = g.createRadialGradient(x, y, 0, x, y, r)
      shade.addColorStop(0, "#ffffff")
      shade.addColorStop(0.75, "#e4e4e4")
      shade.addColorStop(1, "#b4b4b4")
      g.fillStyle = shade
      g.beginPath()
      for (let i = 0; i < 6; i++) {
        const angle = Math.PI / 6 + (i * Math.PI) / 3
        g.lineTo(x + Math.cos(angle) * r * 0.9, y + Math.sin(angle) * r * 0.9)
      }
      g.fill()
    }
  const texture = new CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 8
  return texture
}
/** Coordenadas de la tela: a lo largo de la zapatilla y alrededor de ella. */
function wrap(geometry: BufferGeometry) {
  const { position } = geometry.attributes
  const uv = new Float32Array(position.count * 2)
  for (let i = 0; i < position.count; i++) {
    uv[i * 2] = position.getX(i) / 1.1
    uv[i * 2 + 1] = (Math.atan2(position.getZ(i), position.getY(i) + 1.2) * 5.2) / 1.9
  }
  geometry.setAttribute("uv", new BufferAttribute(uv, 2))
}
const plain = (color: string, roughness: number) => new MeshStandardMaterial({ color, roughness })

/* ---- Modelos hechos con Sculta (modelos/) ---- */
/** Las piezas de un modelo por nombre, en centímetros. */
async function pieces(url: string, length: number) {
  const { scene } = await new GLTFLoader().loadAsync(url)
  scene.updateMatrixWorld(true)
  const box = new Box3().setFromObject(scene)
  const scale = length / (box.max.x - box.min.x)
  const found: [string, BufferGeometry, Material][] = []
  scene.traverse((part) => {
    if (!(part instanceof Mesh)) return
    const geometry = (part.geometry as BufferGeometry).clone().applyMatrix4(part.matrixWorld)
    found.push([
      (part.name || part.parent!.name).split(".")[0],
      geometry.scale(scale, scale, scale),
      part.material as Material,
    ])
  })
  return found
}
function solid(geometry: BufferGeometry, material: Material, name = "") {
  const mesh = new Mesh(geometry, material)
  mesh.name = name
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}
async function makeShoe() {
  const weave = fabric()
  const cloth = plain("#2b2f31", 0.92)
  Object.assign(cloth, { map: weave, bumpMap: weave, bumpScale: 1.7, side: DoubleSide })
  const trim = plain("#141718", 0.7)
  const looks: Record<string, Material> = {
    upper: cloth,
    ribete: trim,
    tirador: trim,
    tope: plain("#0c0e0f", 0.85),
    arito: plain("#c9d0cf", 0.3),
    suela: plain("#111415", 0.6),
  }
  const relief = plain("#454c4f", 0.5)
  const shoe = new Group()
  for (const [name, geometry] of await pieces("/modelos/zapatilla.glb", 27.6)) {
    if (name === "upper") wrap(geometry)
    shoe.add(solid(geometry, looks[name] ?? relief, name))
  }
  // Centrada a lo largo y apoyada en el suelo.
  const { min } = new Box3().setFromObject(shoe)
  shoe.children.forEach((part) => (part as Mesh).geometry.translate(-13, -min.y, 0))
  return shoe
}
async function makePlaces() {
  const places: Kit["places"] = {}
  for (const [name, geometry, material] of await pieces("/modelos/lugares.glb", 120)) {
    const look = material as MeshStandardMaterial
    look.metalness = 0
    look.envMapIntensity = 0.5
    look.color.multiplyScalar(name === "borde" ? 0.8 : 0.62)
    places[name] = [...(places[name] ?? []), solid(geometry, look)]
  }
  return places
}
/** La huella: la suela del modelo vista desde abajo, en blanco y negro. */
function stamp(renderer: WebGLRenderer, shoe: Group) {
  const scene = new Scene()
  scene.background = new Color("#000")
  for (const part of shoe.children as Mesh[]) {
    if (["upper", "ribete", "tirador", "tope", "arito"].includes(part.name)) continue
    const color = part.name === "suela" ? "#555" : "#fff"
    scene.add(new Mesh(part.geometry, new MeshBasicMaterial({ color })))
  }
  const camera = new OrthographicCamera(-15, 15, 7.5, -7.5, 0.1, 60)
  camera.position.set(0, -20, 0)
  camera.up.set(0, 0, 1)
  camera.lookAt(0, 0, 0)
  const target = new WebGLRenderTarget(1024, 512, {
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    samples: 4,
  })
  renderer.toneMapping = NoToneMapping
  renderer.setRenderTarget(target)
  renderer.render(scene, camera)
  renderer.setRenderTarget(null)
  renderer.toneMapping = NeutralToneMapping
  return target.texture
}

/* ---- Suelo ---- */
const flat =
  "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
const world =
  "varying vec2 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}"
const printed = `uniform sampler2D map;uniform float strength,left;varying vec2 v;
float h(vec2 p){if(left<.5)p.y=1.-p.y;return texture2D(map,p,1.2).r;}
void main(){
  vec2 e=vec2(.0035,.007);float c=h(v);
  float d=(h(v+vec2(e.x,0.))-h(v-vec2(e.x,0.)))*.8+(h(v+vec2(0.,e.y))-h(v-vec2(0.,e.y)))*.8;
  float dark=smoothstep(.03,.12,c)*.20+c*.16+max(d,0.)*.75;float light=max(-d,0.)*.75;
  vec3 color=mix(vec3(.30,.19,.09),vec3(1.,.96,.86),light/(dark+light+.001));
  gl_FragColor=vec4(color,clamp(dark+light,0.,.8)*strength);}`
/** Arena, orilla, río y piscina: todo se dibuja con ruido, sin imágenes. */
const terrain = `uniform float t,kind;uniform vec3 shore;varying vec2 p;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*soft(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float web(vec2 p,float t){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=vec2(hash(i+g),hash(i+g+7.7));o=.5+.42*sin(t+6.28*o);float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
vec3 sand(vec2 q){
  float grain=hash(floor(q*9.));float tone=fbm(q*.05)*.6+fbm(q*.35)*.4;
  float slope=fbm((q+vec2(.5,.3))*.22)-fbm(q*.22);
  return vec3(.925,.855,.725)+(tone-.5)*.09+slope*.55+(grain-.5)*.045;}
vec3 water(vec2 q,float depth,vec3 bed){
  vec2 w=q+3.*vec2(fbm(q*.05+t*.06),fbm(q*.05-t*.05));
  float near=web(w*.085,t*.5),far=web(w*.16+3.,t*.4+2.);
  float glints=(1.-smoothstep(0.,.16,near))*.75+(1.-smoothstep(0.,.13,far))*.35;
  vec3 deep=mix(vec3(.36,.72,.70),vec3(.075,.42,.45),smoothstep(0.,1.,depth));
  vec3 c=mix(bed*vec3(.74,.93,.90),deep,clamp(.25+depth*.85,0.,.93));
  return c+glints*mix(.24,.12,depth)*vec3(.9,1.,.95);}
void main(){
  vec3 c;
  if(kind<.5){
    // s es la distancia a la orilla: negativa en la arena y positiva en el agua.
    float s=dot(p,shore.xy)-shore.z+(fbm(p*.028+4.)-.5)*34.+(fbm(p*.09)-.5)*7.+sin(t*.55)*2.2;
    vec3 dry=sand(p);
    float wet=smoothstep(-17.,-7.,s+(fbm(p*.06+9.)-.5)*6.);
    vec3 bed=mix(dry,dry*vec3(.80,.755,.70),wet);
    c=mix(bed,water(p,smoothstep(0.,75.,s),bed),smoothstep(-.6,.6,s));
    float lace=1.-smoothstep(.04,.26,web(p*.17+fbm(p*.1)*2.,t*.3));
    float foam=smoothstep(-.9,.1,s)*(1.-smoothstep(1.2,3.6,s));
    foam=max(foam,lace*smoothstep(1.,3.,s)*(1.-smoothstep(6.,17.,s))*.85);
    float second=s-26.+(fbm(p*.05+20.)-.5)*16.;
    foam=max(foam,smoothstep(-1.,0.,second)*(1.-smoothstep(.4,2.6,second))*.7*smoothstep(.35,.6,fbm(p*.04+t*.03)));
    c=mix(c,vec3(.985,.995,.98),foam*.92);
    c*=1.-.14*smoothstep(-2.6,-.6,s)*(1.-smoothstep(-.6,.1,s));
  }else if(kind<1.5)c=sand(p);
  else if(kind<2.5){
    vec3 bed=vec3(.56,.58,.50)+(fbm(p*.3)-.5)*.35;
    c=water(p*1.1,.12+fbm(p*.03+2.)*.55,bed);
  }else c=water(p*.8,.32,vec3(.55,.83,.83));
  gl_FragColor=vec4(c,1.);}`
const kinds = { shore: 0, sand: 1, river: 2, pool: 3 }
function ground(kind: keyof typeof kinds, shore = new Vector3()) {
  const material = new ShaderMaterial({
    toneMapped: false,
    uniforms: { t: { value: CALM }, kind: { value: kinds[kind] }, shore: { value: shore } },
    vertexShader: world,
    fragmentShader: terrain,
  })
  const mesh = new Mesh(new PlaneGeometry(700, 700), material)
  mesh.rotation.x = -Math.PI / 2
  mesh.userData.clock = material.uniforms.t
  return mesh
}
/** Solo muestra las sombras, sobre el suelo dibujado. */
function shade(y = 0.03, opacity = 0.36, color = "#2a1a0c") {
  const mesh = new Mesh(new PlaneGeometry(400, 400), new ShadowMaterial({ opacity, color }))
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = y
  mesh.receiveShadow = true
  return mesh
}
const place = <T extends Object3D>(object: T, x: number, y: number, z: number, turn = 0) => {
  object.position.set(x, y, z)
  object.rotation.y = turn
  return object
}

/* ---- Escenas ---- */
function props({ light, shoe, places, sole }: Kit) {
  return {
    stage(reach: number) {
      const scene = new Scene()
      scene.environment = light
      scene.environmentIntensity = 0.75
      const sun = new DirectionalLight("#fff3df", 3.4)
      sun.position.set(-0.55, 0.9, -0.35).setLength(90)
      sun.castShadow = true
      sun.shadow.mapSize.set(2048, 2048)
      sun.shadow.radius = 3
      sun.shadow.bias = -0.0006
      sun.shadow.normalBias = 0.05
      const edges = { left: -reach, right: reach, top: reach, bottom: -reach, near: 10, far: 200 }
      Object.assign(sun.shadow.camera, edges)
      scene.add(sun, sun.target)
      return scene
    },
    foot(left = false) {
      const model = shoe.clone(true)
      if (left) model.scale.z = -1
      return new Group().add(model)
    },
    print(strength: number, left = false) {
      const material = new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        uniforms: { map: { value: sole }, strength: { value: strength }, left: { value: +left } },
        vertexShader: flat,
        fragmentShader: printed,
      })
      const mesh = new Mesh(new PlaneGeometry(30, 15), material)
      mesh.rotation.x = -Math.PI / 2
      mesh.position.y = 0.06
      // Dentro de un grupo, para girarla sobre el suelo.
      return new Group().add(mesh)
    },
    rock(name: string, size = 1) {
      const group = new Group().add(...places[name].map((mesh) => mesh.clone()))
      group.scale.setScalar(size)
      return group
    },
  }
}
/** Pone la cámara a una distancia, altura y giro alrededor de un punto. */
function aim(camera: PerspectiveCamera, at: Vector3, distance: number, height: number, turn: number) {
  camera.position.setFromSphericalCoords(distance, Math.PI / 2 - height, turn).add(at)
  camera.lookAt(at)
}
const builders: Record<SceneName, (kit: Kit) => Built> = {
  orilla(kit) {
    const { stage, foot, print } = props(kit)
    const scene = stage(62)
    scene.add(ground("shore", new Vector3(0.52, -0.854, 53)), shade())
    // La caminata va del agua, al fondo, hacia quien mira.
    const heading = -2.12
    const ahead = new Vector2(Math.cos(heading), -Math.sin(heading))
    const step = (object: Object3D, along: number, side: number, turn: number) =>
      scene.add(
        place(
          object,
          ahead.x * along - ahead.y * side,
          0,
          ahead.y * along + ahead.x * side,
          heading + turn,
        ),
      )
    step(foot(true), 8, 7.2, 0.07)
    step(foot(), -5, -7.2, -0.09)
    step(print(1, true), -33, 7.6, 0.08)
    step(print(0.95), -50, -7.4, -0.06)
    step(print(0.75, true), -72, 7, 0.1)
    const camera = new PerspectiveCamera(24, 1, 1, 900)
    return {
      scene,
      camera,
      alive: true,
      frame(width, height) {
        if (width / height < 0.95) aim(camera, new Vector3(5, 0, 14), 270, 0.92, 0.1)
        else aim(camera, new Vector3(-29, 0, -17), 196, 0.86, 0.1)
      },
    }
  },
  giro(kit) {
    const { stage, foot } = props(kit)
    const scene = stage(30)
    const body = foot()
    body.matrixAutoUpdate = false
    const fill = new DirectionalLight("#dff5f0", 1.6)
    fill.position.set(30, -40, 60)
    scene.add(body, fill)
    const camera = new PerspectiveCamera(20, 1, 1, 900)
    // Inclinación y giro de cada vista.
    const poses: Record<Pose, [number, number]> = {
      lado: [0.12, 0.32],
      suela: [-1.3, 0.12],
      arriba: [1.36, 0],
    }
    let now = poses.lado
    let move: { from: [number, number]; to: [number, number]; start: number } | undefined
    const center = new Matrix4().makeTranslation(0, -4, 0)
    return {
      scene,
      camera,
      frame(width, height) {
        if (move) {
          const t = still() ? 1 : Math.min(1, (performance.now() - move.start) / 800)
          const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2
          const { from, to } = move
          now = [from[0] + (to[0] - from[0]) * eased, from[1] + (to[1] - from[1]) * eased]
          if (t === 1) move = undefined
        }
        body.matrix.makeRotationX(now[0]).multiply(new Matrix4().makeRotationY(now[1])).multiply(center)
        aim(camera, new Vector3(), Math.max(84, (84 * 1.45 * height) / width), 0, 0)
        return !!move
      },
      pose(pose) {
        // Por el camino más corto, aunque ya haya dado varias vueltas.
        const lap = 2 * Math.PI
        const short = now[1] - lap * Math.round((now[1] - poses[pose][1]) / lap)
        move = { from: [now[0], short], to: poses[pose], start: performance.now() }
      },
      turn(x, y) {
        move = undefined
        now = [Math.max(-1.55, Math.min(1.55, now[0] + y)), now[1] + x]
      },
    }
  },
  rio(kit) {
    const { stage, foot, rock } = props(kit)
    const scene = stage(60)
    scene.add(ground("river"), shade(0.05, 0.28, "#04302f"))
    const stones: [string, number, number, number, number, number][] = [
      ["piedra_a", 0, -3.6, 0, 0.3, 1.25],
      ["piedra_b", 34, -2.6, -20, 1, 1.2],
      ["piedra_c", -33, -1.8, 12, 0.6, 1.3],
      ["piedra_d", 30, -1, 16, 2, 1.2],
      ["piedra_b", -40, -2.8, -30, 2.2, 1.5],
      ["piedra_c", 12, -1.6, -36, 2, 1.4],
      ["piedra_d", -13, -1.2, 27, 0.4, 1.2],
      ["piedra_a", 72, -3, -48, 1.2, 1.4],
      ["piedra_a", -86, -4, -8, 2.4, 1.3],
    ]
    for (const [name, x, y, z, turn, size] of stones) scene.add(place(rock(name, size), x, y, z, turn))
    scene.add(place(foot(), 1, 4.2, 0, 2.75))
    return around(scene, true)
  },
  playa(kit) {
    const { stage, foot, print } = props(kit)
    const scene = stage(60)
    scene.add(ground("sand"), shade())
    scene.add(place(foot(), 2, 0, 4, 2.75), place(foot(true), 12, 0, -13, 2.6))
    scene.add(place(print(1), 31, 0, 13, 2.7), place(print(0.95, true), 41, 0, -5, 2.7))
    scene.add(place(print(0.9), 59, 0, 23, 2.7), place(print(0.8, true), 68, 0, 5, 2.7))
    return around(scene, false)
  },
  piscina(kit) {
    const { stage, foot, rock } = props(kit)
    const scene = stage(60)
    const joint = new Mesh(new BoxGeometry(500, 6, 200), plain("#a9aea6", 1))
    scene.add(place(ground("pool"), 0, -4, 0), place(joint, 0, -3.5, 84.5), shade(-3.9, 0.22, "#03403f"))
    for (let column = -3; column < 5; column++)
      for (let row = 0; row < 4; row++) {
        const tile = rock("borde")
        tile.scale.x = 0.343
        scene.add(place(tile, column * 42 - 12 + (row % 2) * 21, 0, 2 + row * 35))
      }
    scene.add(place(foot(), 2, 0, 5, 2.86), place(foot(true), 10, 0, -8, 2.86))
    return around(scene, true)
  },
  huellas(kit) {
    const { stage, print } = props(kit)
    const scene = stage(60)
    scene.add(ground("sand"))
    for (let i = 0; i < 15; i++) {
      const left = i % 2 === 1
      scene.add(place(print(1, left), -168 + i * 24, 0, left ? -8 : 8, left ? 0.1 : -0.1))
    }
    const camera = new PerspectiveCamera(20, 1, 1, 900)
    camera.up.set(0, 0, -1)
    return {
      scene,
      camera,
      frame() {
        camera.position.set(0, 278, 25)
        camera.lookAt(0, 0, 25)
      },
    }
  },
}
/** La misma mirada para el río, la playa y la piscina. */
function around(scene: Scene, alive: boolean): Built {
  const camera = new PerspectiveCamera(24, 1, 1, 900)
  return {
    scene,
    camera,
    alive,
    frame: (width, height) =>
      aim(camera, new Vector3(4, 1, 0), width / height > 1.4 ? 100 : 118, 0.62, -0.25),
  }
}

/* ---- Dibujo ---- */
type View = Built & { canvas: HTMLCanvasElement; seen: boolean; dirty: boolean }
const views = new Set<View>()
let kit: Promise<Kit> | undefined
let running = false
let last = 0

async function prepare(): Promise<Kit> {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  // Las sombras se calculan solo cuando algo cambia de lugar, no en cada ola.
  renderer.shadowMap.autoUpdate = false
  renderer.toneMapping = NeutralToneMapping
  // Si el equipo suelta la tarjeta de video, vuelven las imágenes fijas.
  renderer.domElement.addEventListener("webglcontextlost", () => {
    for (const { canvas } of views) delete canvas.dataset.ready
    views.clear()
  })
  const [shoe, places] = await Promise.all([makeShoe(), makePlaces()])
  const light = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture
  return { renderer, light, shoe, places, sole: stamp(renderer, shoe) }
}
/** Una sola tarjeta de video para todas las escenas: se dibuja aparte y se copia a cada lienzo. */
function draw({ renderer }: Kit, view: View, now: number) {
  const { canvas, scene, camera } = view
  const { clientWidth: width, clientHeight: height } = canvas
  if (!width || !height) return
  const ratio = Math.min(devicePixelRatio, 2, 2600 / width)
  const w = Math.round(width * ratio)
  const h = Math.round(height * ratio)
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h })
  renderer.shadowMap.needsUpdate = view.dirty
  view.dirty = !!view.frame(width, height)
  camera.aspect = width / height
  camera.updateProjectionMatrix()
  for (const { userData } of scene.children)
    if (userData.clock) userData.clock.value = CALM + (still() ? 0 : now / 1000)
  renderer.setSize(w, h, false)
  renderer.render(scene, camera)
  const output = canvas.getContext("2d")!
  output.clearRect(0, 0, w, h)
  output.drawImage(renderer.domElement, 0, 0)
  canvas.dataset.ready = ""
}
function wake() {
  if (running) return
  running = true
  requestAnimationFrame(loop)
}
async function loop(now: number) {
  const ready = await kit!
  // El agua va a unos 30 cuadros por segundo; girar la zapatilla, a todos los que dé la pantalla.
  const wave = now - last > 32
  if (wave) last = now
  let more = false
  for (const view of views) {
    if (!view.seen) continue
    const moving = !!view.alive && !still()
    if (view.dirty || (moving && wave)) draw(ready, view, now)
    more ||= moving || view.dirty
  }
  running = more && !document.hidden
  if (running) requestAnimationFrame(loop)
}
/** Empieza a dibujar una escena en el lienzo. Falla si el equipo no puede mostrar 3D. */
export async function open(canvas: HTMLCanvasElement, name: SceneName): Promise<Stage> {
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
    pose(pose) {
      view.pose?.(pose)
      touch()
    },
    turn(x, y) {
      view.turn?.(x, y)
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
