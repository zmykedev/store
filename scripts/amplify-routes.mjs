import { SECURITY } from "./server.mjs"
/** Lo que entrega la red de AWS sin pasar por el servidor lleva los mismos encabezados que el resto. */
const headers = { ...SECURITY, "Strict-Transport-Security": "max-age=31536000" }
const compute = { kind: "compute", computeName: "default" }
const files = (source, cacheControl) => ({
  source,
  headers,
  target: { kind: "static", cacheControl },
  fallback: compute,
})
/** Amplify usa la primera ruta que coincide. */
export const manifest = {
  version: 1,
  routes: [
    { source: "^/(api|fotos)/.*$", target: compute },
    // El nombre de estos archivos cambia con su contenido.
    files("^/_next/static/.*$", "public, max-age=31536000, immutable"),
    files("^/images/.*$", "public, max-age=3600"),
    files("^/.*\\.[a-z0-9]+$", "public, max-age=0, must-revalidate"),
    // Las páginas pasan por el servidor, que define la política de contenido de cada una.
    { source: "^/.*$", target: compute },
  ],
  compute: {
    default: { runtime: "NodeJs-24.x", directory: "compute/default", entrypoint: "index.js" },
  },
  staticAssets: "static",
}
