// Escribe el modelo de la zapatilla para Sculta (3D). Ver "Modelos 3D" en el README.
const L = 26
const pchip = (P) => (x) => {
  // Catmull-ish monotone
  const n = P.length
  if (x <= P[0][0]) return P[0][1]
  if (x >= P[n - 1][0]) return P[n - 1][1]
  const d = [],
    m = []
  for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]))
  m[0] = d[0]
  m[n - 1] = d[n - 2]
  for (let i = 1; i < n - 1; i++)
    m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])
  let i = 0
  while (x > P[i + 1][0]) i++
  const h = P[i + 1][0] - P[i][0],
    t = (x - P[i][0]) / h
  return (
    (2 * t ** 3 - 3 * t * t + 1) * P[i][1] +
    (t ** 3 - 2 * t * t + t) * h * m[i] +
    (-2 * t ** 3 + 3 * t * t) * P[i + 1][1] +
    (t ** 3 - t * t) * h * m[i + 1]
  )
}
const W = pchip([
  [0, 3.0],
  [4, 3.35],
  [9, 3.35],
  [13, 3.8],
  [18, 4.75],
  [21, 4.8],
  [24, 4.5],
  [26, 4.2],
])
const C = pchip([
  [0, 0],
  [6, 0.1],
  [11, 0.35],
  [17, 0.25],
  [22, -0.35],
  [26, -1.0],
])
const ends = (x, rh, rt, p = 2) => {
  let e = 1
  if (x < rh) e *= Math.pow(Math.max(0, 1 - Math.pow((rh - x) / rh, p)), 1 / p)
  if (x > L - rt) e *= Math.pow(Math.max(0, 1 - Math.pow((x - L + rt) / rt, p)), 1 / p)
  return e
}
const w = (x) => W(x) * ends(x, 3.4, 6.2, 2.1)
const H = pchip([
  [0, 8.6],
  [4, 8.6],
  [9, 8.5],
  [11.5, 7.7],
  [14, 6.35],
  [17, 4.9],
  [20, 3.8],
  [23, 2.95],
  [26, 2.3],
])
const h = (x) => H(x) * ends(x, 0.01, 3.0, 2.1)
const spring = (x) => (x > 17 ? 0.011 * (x - 17) ** 2 : 0)
const topline = pchip([
  [-1, 7.9],
  [0, 7.6],
  [1.2, 7.0],
  [4, 5.75],
  [7, 5.55],
  [9.3, 6.0],
  [11, 6.9],
  [12, 7.6],
])
// sección: abajo plana, arriba superelipse que se cierra
const sup = (c, p) => Math.sign(c) * Math.abs(c) ** p
const lean = (x) => (x < 1.4 ? 0.55 * (1 - x / 1.4) : 0)
function sec(x, g = 0, z0 = 0) {
  const pts = [],
    ww = Math.max(0.02, w(x) - g),
    hh = Math.max(0.03, h(x) - g * 1.0)
  const N = 36
  for (let i = 0; i <= N; i++) {
    const a = (Math.PI * i) / N
    pts.push([C(x) + ww * sup(Math.cos(a), 0.82), z0 + spring(x) + (hh - z0) * sup(Math.sin(a), 0.92)])
  }
  for (let i = 1; i < 8; i++) {
    const t = -1 + (2 * i) / 8
    pts.push([C(x) + ww * t * 0.97, z0 + spring(x) - 0.0])
  }
  return pts
}
const f = (n) => +n.toFixed(4)
const stations = (a, b, n) =>
  Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1)
    return a + (b - a) * (0.5 - 0.5 * Math.cos(Math.PI * t)) * 0.75 + (b - a) * t * 0.25
  })
const loft = (name, xs, fn) =>
  `${name} = loft([${xs
    .map(
      (x) =>
        `(${f(x)}, [${fn(x)
          .map(([y, z]) => `(${f(-z)},${f(y)})`)
          .join(",")}])`,
    )
    .join(", ")}]) | rot(0,90,0)`
let s = 'units("cm")\n'
s += loft("_out", stations(0.02, L - 0.02, 72), (x) => sec(x)) + "\n"
s += loft("_in", stations(0.35, L - 0.6, 60), (x) => sec(x, 0.3, 0.35)) + "\n"
const cut = []
for (let x = -1; x <= 12; x += 0.25) cut.push([x, topline(x)])
cut.push([12.6, 12], [-1, 12])
s += `_open = extrude2d([${cut.map(([x, z]) => `(${f(x)},${f(z)})`).join(",")}], -9, 9, plane="xz")\n`
s += `upper = _out | cut(_in) | cut(_open) | smooth(50) | mat("tela", color=(0.085,0.09,0.095), roughness=0.85)\n`
// ribete del borde
const yAt = (x, z) => {
  const r = Math.min(1, Math.max(0, z / h(x)))
  const a = Math.asin(r ** (1 / 0.92))
  return w(x) * Math.cos(a) ** 0.82
}
let xe = 11
while (topline(xe) < h(xe) - 0.004) xe += 0.002
const side = []
for (let i = 0; i <= 400; i++) {
  const x = 0.04 + (xe - 0.04) * (0.5 - 0.5 * Math.cos((Math.PI * i) / 400))
  side.push([x, yAt(x, topline(x)), topline(x)])
}
const loop = [
  ...side.map(([x, y, z]) => [x, C(x) + y, z]),
  ...[...side].reverse().map(([x, y, z]) => [x, C(x) - y, z]),
]
const cum = [0]
const lp = [...loop, loop[0]]
for (let i = 1; i < lp.length; i++)
  cum.push(cum[i - 1] + Math.hypot(...lp[i].map((v, k) => v - lp[i - 1][k])))
const rim = [],
  NR = 64
for (let k = 0, i = 0; k < NR; k++) {
  const t = (cum.at(-1) * k) / NR
  while (cum[i + 1] < t) i++
  const u = (t - cum[i]) / (cum[i + 1] - cum[i] || 1)
  rim.push(lp[i].map((v, j) => v + (lp[i + 1][j] - v) * u))
}
s += `_c = circle2d(0.17, segs=10)\nribete = sweep(_c, [${rim.map((p) => `(${p.map(f).join(",")})`).join(",")}], closed=true) | smooth(60) | mat("ribete", color=(0.05,0.053,0.056), roughness=0.6)\n`
s += `tirador = arc_tube(center=(0,0,8.2), rx=0.36, rz=1.35, start=-60, end=240, r=0.11) | scale(1,3.6,1) | rot(0,-9,0) | move(1.45,0.05,0) | smooth(60) | mat("ribete", color=(0.05,0.053,0.056), roughness=0.6)\n`
// tope del cordón elástico, sin logo
s += `_tab = extrude2d(regpoly2d(6,0.92) | fillet2d(0.2), 0, 0.3) | rot(0,24,0) | move(12.6,0.32,7.05)\n_ring = torus(0.42,0.13,segs=28) | rot(0,20,0) | move(11.45,0.32,7.75)\ntope = _tab | mat("goma", color=(0.04,0.042,0.045), roughness=0.4)\narito = _ring | mat("arito", color=(0.72,0.75,0.75), roughness=0.3)\n`
// suela
const so = (x) => {
  const ww = Math.max(0.05, w(x) + 0.16),
    z = spring(x)
  const p = []
  const R = 0.2
  const t0 = -0.5,
    t1 = 0.12
  const N = 5
  const arc = (cx, cz, a0, a1) => {
    for (let i = 0; i <= N; i++) {
      const a = a0 + ((a1 - a0) * i) / N
      p.push([C(x) + cx + R * Math.cos(a) * Math.min(1, ww / 0.4), z + cz + R * Math.sin(a)])
    }
  }
  const q = Math.max(0.02, ww - R)
  arc(q, t1 - R, 0, Math.PI / 2)
  arc(-q, t1 - R, Math.PI / 2, Math.PI)
  arc(-q, t0 + R, Math.PI, 1.5 * Math.PI)
  arc(q, t0 + R, 1.5 * Math.PI, 2 * Math.PI)
  return p
}
s +=
  loft("suela", stations(-0.12, L + 0.1, 64), so).replace(/$/, "") +
  ' | smooth(50) | mat("suela", color=(0.055,0.058,0.062), roughness=0.5)\n'
// relieve hexagonal
const hex = [],
  r = 0.5,
  dx = r * 1.5 + 0.13,
  dy = r * Math.sqrt(3) + 0.15
const rounds = [
  [3, 0.1, 1.15],
  [6.4, -0.9, 0.55],
  [8.6, 1.2, 0.6],
  [18.2, 2.2, 0.85],
  [18.9, -2.2, 1.15],
  [15.4, -1.0, 0.7],
]
for (let i = 0; i < 30; i++)
  for (let j = -6; j <= 6; j++) {
    const x = 1 + i * dx,
      y = (j + (i % 2) / 2) * dy
    if (x > 21) continue
    if (Math.abs(y - C(x)) > w(x) - 0.62) continue
    if (x > 6.5 && x < 14.5 && y < C(x) - w(x) * 0.45) continue
    if (rounds.some(([a, b, R]) => Math.hypot(a - x, b - y) < R + 0.42)) continue
    hex.push([x, y])
  }
s += `_h = cyl(${r},0.26,segs=6)\n`
const at = (P, z = -0.6) => P.map(([x, y]) => `(${f(x)},${f(y)},${f(z + spring(x))})`).join(",")
s += `relieve = union([_h | move(${hex.map(([x, y]) => `${f(x)},${f(y)},${f(-0.6 + spring(x))}`).join("), _h | move(")})]) | flat() | mat("relieve", color=(0.1,0.105,0.11), roughness=0.42)\n`
s += `circulos = union([${rounds.map(([x, y, R]) => `pipe(${R},${f(R * 0.78)},0.28) | move(${x},${y},${f(-0.6 + spring(x))}), cyl(${f(R * 0.52)},0.28,segs=24) | move(${x},${y},${f(-0.6 + spring(x))})`).join(", ")}]) | mat("relieve", color=(0.1,0.105,0.11), roughness=0.42)\n`
// dedos: cinco ranuras en relieve
s += `dedos = union([${[-2.9, -1.7, -0.5, 0.7, 1.9].map((y, i) => `capsule(0.3,${[1.0, 1.7, 2.0, 2.0, 1.4][i]}) | rot(0,${f(90 - 6.0)},${[-8, -4, 0, 5, 10][i]}) | move(${[22.6, 23.1, 23.2, 22.9, 22.4][i]},${y},${f(-0.47 + spring([22.6, 23.1, 23.2, 22.9, 22.4][i]))})`).join(", ")}]) | mat("relieve", color=(0.1,0.105,0.11), roughness=0.42)\n`
s += `banda = box(0.22,8.2,0.25) | rot(0,0,-8) | move(21.2,-0.2,${f(-0.58 + spring(21.2))}) | mat("relieve", color=(0.1,0.105,0.11), roughness=0.42)\n`
process.stdout.write(s)
