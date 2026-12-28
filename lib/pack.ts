/** Datos y reglas de las zapatillas de agua: un producto que se vende por par o en pack de tres. Los nombres de sus variantes en la base deben coincidir con estos. */
export const PACK_ID = "pack-zapatillas-agua"
export const PACK_PAGE = "/pack-3-zapatillas-de-agua-unisex/"
/** Fotos de su página: se usan mientras el producto no tenga otras en la administración. */
export const PACK_IMAGE = "/images/pack-zapatillas-agua.webp"
export const PAIR_IMAGE = "/images/zapatillas-agua-par.webp"
export const PAIRS = 3
/** Precios de apertura, mientras cargan los de la base. */
export const SINGLE_PRICE = 14990
/** Los tres pares juntos: cada par sale más barato que suelto. */
export const PACK_PRICE = 34990
/** Tallas de menor a mayor, con el largo máximo de pie en centímetros. */
export const fits = [
  { name: "36-37", cm: 23.6 },
  { name: "38-39", cm: 24.8 },
  { name: "40-41", cm: 26.1 },
  { name: "42-43", cm: 27.3 },
  { name: "44-45", cm: 28.4 },
]
export const FOOT = { min: 22, max: fits[fits.length - 1].cm, start: 25.5 }
export const centimeters = (cm: number) => cm.toFixed(1).replace(".", ",") + " cm"
/** Primera talla cuyo largo es igual o mayor al del pie. */
export const recommend = (cm: number) => (fits.find((f) => f.cm >= cm) ?? fits[fits.length - 1]).name
/**
 * Las tres tallas en una sola variante, ordenadas de menor a mayor: elegir las mismas tallas en otro
 * orden es el mismo pack. Este texto se guarda en los carros: si cambia, los packs guardados dejan de valer.
 */
export function packSize(sizes: string[]) {
  const [a, b, c] = [...sizes].sort()
  return `3 pares, tallas ${a}, ${b} y ${c}`
}
export const singleSize = (size: string) => "1 par, talla " + size
export const singleSizes = fits.map((f) => singleSize(f.name))
/** Todas las combinaciones posibles; así el pack se valida igual que cualquier otra variante. */
export const packSizes = fits.flatMap((a, i) =>
  fits.slice(i).flatMap((b, j) => fits.slice(i + j).map((c) => packSize([a.name, b.name, c.name]))),
)
