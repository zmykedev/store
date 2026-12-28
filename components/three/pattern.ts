import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, type BufferGeometry } from "three"
import type { Product } from "@/lib/store"

const pi = Math.PI
type Vec = [number, number, number]
const build = (geometry: BufferGeometry, color: string, position: Vec = [0,0,0], rotation: Vec = [0,0,0]) => {
  geometry.rotateX(rotation[0]).rotateY(rotation[1]).rotateZ(rotation[2]).translate(...position)
  const uv = geometry.attributes.uv
  for (let i=0;i<uv.count;i++) uv.setXY(i,Math.max(0,Math.min(1,uv.getX(i))),Math.max(0,Math.min(1,uv.getY(i))))
  geometry.userData.color = color
  return geometry
}
const cylinder = (top: number, bottom: number, height: number, color: string, pos: Vec, rot: Vec = [0,0,0]) =>
  build(new CylinderGeometry(top,bottom,height,48,1),color,pos,rot)
const box = (w: number,h: number,d: number,color:string,pos:Vec) => build(new BoxGeometry(w,h,d),color,pos)
const headphones = (c:string) => [
  build(new TorusGeometry(1.03,.12,20,64,pi),c,[0,.22,0]),
  ...[-1,1].flatMap(side=>[
    cylinder(.46,.46,.39,c,[side*1.03,-.25,0],[0,0,pi/2]),
    cylinder(.45,.45,.21,"#202626",[side*.77,-.25,0],[0,0,pi/2]),
    box(.23,.46,.23,"#515e59",[side,0.1,0]),
  ]),
]
const tumbler = (c:string) => [
  cylinder(.55,.40,2.2,c,[0,-.1,0]),
  cylinder(.58,.55,.16,"#d8d9cd",[0,1.04,0]),
  box(.24,.08,.35,"#80958b",[.04,1.16,.08]),
  cylinder(.43,.41,.08,"#698374",[0,-1.23,0]),
]
const lamp = (c:string) => [
  cylinder(.53,.65,.18,c,[0,-.91,0]),
  cylinder(.22,.52,1.44,c,[0,-.12,0]),
  build(new SphereGeometry(.85,48,24,0,2*pi,0,pi/2),c,[0,.4,0]),
  cylinder(.85,.85,.08,"#c8bd9f",[0,.39,0]),
  cylinder(.075,.075,.035,"#b0a88b",[0,-.45,.445],[pi/2,0,0]),
]
const speaker = (c:string) => [
  box(1.92,1.02,.68,c,[0,0,0]),
  box(1.82,.92,.09,"#273c34",[0,0,.385]),
  box(.48,.06,.26,"#172f29",[0,.53,0]),
  build(new TorusGeometry(.33,.055,12,32),c,[1.19,.02,0]),
]
export function pattern(product:Product) {
  const models = { headphones, tumbler, lamp, speaker }
  return models[product.shape ?? "speaker"](product.hex ?? "#80958b")
}
