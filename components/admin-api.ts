export class Problem extends Error {
  constructor(
    readonly status: number,
    message?: string,
  ) {
    super(message ?? "No pudimos guardar el cambio. Vuelve a intentarlo.")
  }
}
/** Llama a una ruta de /api/admin/. Si falla, lanza un Problem con el mensaje del servidor. */
export async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const file = body instanceof Blob
  const response = await fetch("/api/admin/" + path, {
    method,
    cache: "no-store",
    headers: file || method === "GET" ? {} : { "Content-Type": "application/json" },
    body: file ? body : body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null)
  if (response?.ok) return (await response.json()) as T
  const { message } = ((await response?.json().catch(() => null)) ?? {}) as { message?: string }
  throw new Problem(response?.status ?? 0, message)
}
