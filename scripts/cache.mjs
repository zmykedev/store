/** Cuánto guarda el navegador cada archivo público. La primera regla que coincide manda. */
export const CACHE = [
  // El nombre de estos archivos cambia con su contenido.
  ["^/_next/static/.*$", "public, max-age=31536000, immutable"],
  // Conservan el nombre al cambiar: un día como máximo con la versión anterior.
  ["^/(images|modelos)/.*$", "public, max-age=86400"],
  ["^/.*\\.[a-z0-9]+$", "public, max-age=0, must-revalidate"],
]
export const cacheOf = (pathname) => CACHE.find(([source]) => new RegExp(source).test(pathname))?.[1]
