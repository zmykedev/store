const SIDE = 1400
const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.85))
/** Reduce la foto en el teléfono antes de subirla: una original pesa varios megas. */
export async function shrink(file: Blob) {
  const image = await createImageBitmap(file)
  const scale = Math.min(1, SIDE / Math.max(image.width, image.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  const context = canvas.getContext("2d")!
  // JPG no tiene transparencia: sin este fondo, quedaría negra.
  context.fillStyle = "#fff"
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  const webp = await toBlob(canvas, "image/webp")
  // Safari no crea WebP y entrega un PNG, mucho más pesado.
  const result = webp?.type === "image/webp" ? webp : await toBlob(canvas, "image/jpeg")
  if (!result) throw new Error("Foto ilegible")
  return result
}
