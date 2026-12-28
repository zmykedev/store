export const reply = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "no-store" } })
export const problem = (status: number, message?: string) => reply({ error: status, message }, status)
