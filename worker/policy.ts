const META = "https://connect.facebook.net"
/**
 * Next escribe scripts dentro del HTML exportado. En vez de permitir cualquiera ('unsafe-inline'),
 * se autoriza la huella exacta de cada uno: un script inyectado no se ejecuta.
 */
async function policy(html: string, pixel: boolean) {
  const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)]
  const hashes = await Promise.all(
    inline.map(async ([, code]) => {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code))
      return "'sha256-" + btoa(String.fromCharCode(...new Uint8Array(digest))) + "'"
    }),
  )
  return [
    "default-src 'self'",
    "script-src " + ["'self'", ...new Set(hashes), ...(pixel ? [META] : [])].join(" "),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:" + (pixel ? " https://www.facebook.com" : ""),
    ...(pixel ? [`connect-src 'self' ${META} https://www.facebook.com`] : []),
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ")
}
const policies = new Map<string, Promise<string>>()
/**
 * Las páginas no cambian mientras el servidor está en marcha: cada política se calcula una vez.
 * `pixel` autoriza los dominios del píxel de Meta; solo lo piden las páginas que venden.
 */
export function policyOf(html: string, pixel = false) {
  const key = pixel + html
  const known = policies.get(key) ?? policy(html, pixel)
  policies.set(key, known)
  return known
}
