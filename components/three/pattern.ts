import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, type BufferGeometry } from "three"
import type { Product } from "@/lib/store"

const pi = Math.PI
type Vec = [number, number, number]
const build = (
  geometry: BufferGeometry,
  color: string,
  position: Vec = [0, 0, 0],
  rotation: Vec = [0, 0, 0],
) => {
  geometry
    .rotateX(rotation[0])
    .rotateY(rotation[1])
    .rotateZ(rotation[2])
    .translate(...position)
  const uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, Math.max(0, Math.min(1, uv.getX(i))), Math.max(0, Math.min(1, uv.getY(i))))
  geometry.userData.color = color
  return geometry
}
const cylinder = (
  top: number,
  bottom: number,
  height: number,
  color: string,
  pos: Vec,
  rot: Vec = [0, 0, 0],
) => build(new CylinderGeometry(top, bottom, height, 48, 1), color, pos, rot)
const box = (w: number, h: number, d: number, color: string, pos: Vec) =>
  build(new BoxGeometry(w, h, d), color, pos)
const headphones = (c: string) => [
  build(new TorusGeometry(1.03, 0.12, 20, 64, pi), c, [0, 0.22, 0]),
  ...[-1, 1].flatMap((side) => [
    cylinder(0.46, 0.46, 0.39, c, [side * 1.03, -0.25, 0], [0, 0, pi / 2]),
    cylinder(0.45, 0.45, 0.21, "#202626", [side * 0.77, -0.25, 0], [0, 0, pi / 2]),
    box(0.23, 0.46, 0.23, "#515e59", [side, 0.1, 0]),
  ]),
]
const tumbler = (c: string) => [
  cylinder(0.55, 0.4, 2.2, c, [0, -0.1, 0]),
  cylinder(0.58, 0.55, 0.16, "#d8d9cd", [0, 1.04, 0]),
  box(0.24, 0.08, 0.35, "#80958b", [0.04, 1.16, 0.08]),
  cylinder(0.43, 0.41, 0.08, "#698374", [0, -1.23, 0]),
]
const lamp = (c: string) => [
  cylinder(0.53, 0.65, 0.18, c, [0, -0.91, 0]),
  cylinder(0.22, 0.52, 1.44, c, [0, -0.12, 0]),
  build(new SphereGeometry(0.85, 48, 24, 0, 2 * pi, 0, pi / 2), c, [0, 0.4, 0]),
  cylinder(0.85, 0.85, 0.08, "#c8bd9f", [0, 0.39, 0]),
  cylinder(0.075, 0.075, 0.035, "#b0a88b", [0, -0.45, 0.445], [pi / 2, 0, 0]),
]
const speaker = (c: string) => [
  box(1.92, 1.02, 0.68, c, [0, 0, 0]),
  box(1.82, 0.92, 0.09, "#273c34", [0, 0, 0.385]),
  box(0.48, 0.06, 0.26, "#172f29", [0, 0.53, 0]),
  build(new TorusGeometry(0.33, 0.055, 12, 32), c, [1.19, 0.02, 0]),
]
export function pattern(product: Product) {
  const models = { headphones, tumbler, lamp, speaker }
  return models[product.shape ?? "speaker"](product.hex ?? "#80958b")
}
