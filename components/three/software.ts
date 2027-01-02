import type { BufferGeometry } from "three"
type Pixels = Pick<ImageData, "data" | "width" | "height">

// Proyección ortográfica con búfer de profundidad para equipos sin WebGL 2.
export function paint(
  output: Pixels,
  source: Pixels,
  meshes: BufferGeometry[],
  angle: number,
  zoom: number,
) {
  const { width: w, height: h, data } = output
  const scale = Math.min(w, h) * 0.3 * zoom
  const depth = new Float32Array(w * h).fill(-Infinity)
  const c = Math.cos(angle),
    s = Math.sin(angle)
  for (const mesh of meshes) {
    const position = mesh.attributes.position,
      uv = mesh.attributes.uv,
      normal = mesh.attributes.normal
    const indices = mesh.index!.array
    const hex = mesh.userData.color as string | undefined
    const color = hex ? [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) : null
    const vertices = Array.from({ length: position.count }, (_, i) => {
      const z = position.getZ(i) * c - position.getX(i) * s
      const nz = normal.getZ(i) * c - normal.getX(i) * s
      return {
        x: w / 2 + scale * (position.getX(i) * c + position.getZ(i) * s),
        y: h / 2 - scale * (position.getY(i) * 0.99 - z * 0.14),
        z: z + position.getY(i) * 0.14,
        light:
          0.58 +
          0.42 *
            Math.abs(
              0.83 * nz + 0.43 * normal.getY(i) - 0.32 * (normal.getX(i) * c + normal.getZ(i) * s),
            ),
        u: uv.getX(i) * (source.width - 1),
        v: (1 - uv.getY(i)) * (source.height - 1),
      }
    })
    for (let i = 0; i < indices.length; i += 3) {
      const a = vertices[indices[i]],
        b = vertices[indices[i + 1]],
        d = vertices[indices[i + 2]]
      const ax = b.x - a.x,
        ay = b.y - a.y,
        bx = d.x - a.x,
        by = d.y - a.y,
        det = ax * by - ay * bx
      if (Math.abs(det) < 0.0001) continue
      const top = Math.max(0, Math.ceil(Math.min(a.y, b.y, d.y))),
        bottom = Math.min(h - 1, Math.max(a.y, b.y, d.y))
      const left = Math.max(0, Math.ceil(Math.min(a.x, b.x, d.x))),
        right = Math.min(w - 1, Math.max(a.x, b.x, d.x))
      for (let y = top; y <= bottom; y++)
        for (let x = left; x <= right; x++) {
          const wb = ((x - a.x) * by - (y - a.y) * bx) / det,
            wd = (ax * (y - a.y) - ay * (x - a.x)) / det,
            wa = 1 - wb - wd
          if (wa < -0.001 || wb < -0.001 || wd < -0.001) continue
          const z = wa * a.z + wb * b.z + wd * d.z
          const offset = y * w + x
          if (z <= depth[offset]) continue
          depth[offset] = z
          const px = Math.round(wa * a.u + wb * b.u + wd * d.u),
            py = Math.round(wa * a.v + wb * b.v + wd * d.v)
          const src = (px + py * source.width) * 4
          const light = wa * a.light + wb * b.light + wd * d.light
          for (let k = 0; k < 3; k++) data[offset * 4 + k] = (color?.[k] ?? source.data[src + k]) * light
          data[offset * 4 + 3] = 255
        }
    }
  }
}
