export const states = { todo: "Pendiente", doing: "En curso", done: "Lista" } as const
export type Stage = keyof typeof states
export const priorities = { alta: "Alta", media: "Media", baja: "Baja" } as const
export type Priority = keyof typeof priorities
export const sprints = [
  { id: "S0", name: "Sprint 0: Base", goal: "Tener dónde guardar productos y pedidos." },
  { id: "S1", name: "Sprint 1: Catálogo real", goal: "Administrar y mostrar lo que vendes." },
  { id: "S2", name: "Sprint 2: Pedidos por WhatsApp", goal: "Recibir y seguir pedidos completos." },
  { id: "S3", name: "Sprint 3: Apertura", goal: "Vender con confianza." },
  { id: "D", name: "Después del MVP", goal: "Ideas que no bloquean la apertura." },
] as const
export type SprintId = (typeof sprints)[number]["id"]
/** Lo que cuenta para el avance del MVP. */
export const inMvp = (story: Story) => story.sprint !== "D"
export type Story = {
  code: string
  sprint: SprintId
  title: string
  story: string
  criteria: string[]
  priority: Priority
  status: Stage
}
/**
 * Plan del MVP. Al terminar una HU se cambia aquí su `status` en el mismo PR:
 * cuando el PR llega a main, el panel publicado queda al día.
 */
export const plan: Story[] = [
  {
    code: "HU-01",
    sprint: "S0",
    title: "Panel del MVP",
    story:
      "Como dueño, quiero ver las historias del MVP por sprint, para saber qué falta y agregar nuevas.",
    criteria: ["Muestra el avance total y por sprint", "Permite agregar, editar y borrar HU propias"],
    priority: "alta",
    status: "done",
  },
  {
    code: "HU-02",
    sprint: "S0",
    title: "Base de datos",
    story:
      "Como dueño, quiero guardar productos y pedidos en una base de datos, para no perder información.",
    criteria: ["Base de datos creada en Render", "Tablas definidas", "Tienda conectada a la base"],
    priority: "alta",
    status: "done",
  },
  {
    code: "HU-03",
    sprint: "S0",
    title: "Acceso de administrador",
    story:
      "Como dueño, quiero entrar con mi correo y contraseña, para que solo yo administre la tienda.",
    criteria: ["Un visitante no puede ver ni cambiar datos de administración", "Puedo cerrar sesión"],
    priority: "alta",
    status: "done",
  },
  {
    code: "HU-04",
    sprint: "S1",
    title: "Crear y editar productos",
    story: "Como dueño, quiero crear y editar productos, para mantener el catálogo sin tocar código.",
    criteria: [
      "Nombre, descripción, medidas, categoría, precio y variantes",
      "Puedo crear categorías, como Deportes o Virales, sin tocar código",
      "Puedo ocultar un producto sin borrarlo",
    ],
    priority: "alta",
    status: "done",
  },
  {
    code: "HU-05",
    sprint: "S1",
    title: "Fotos de productos",
    story: "Como dueño, quiero subir fotos de cada producto, para mostrar lo que realmente vendo.",
    criteria: ["Puedo subirlas desde el celular", "Se ven bien en móvil y escritorio"],
    priority: "alta",
    status: "done",
  },
  {
    code: "HU-06",
    sprint: "S1",
    title: "Catálogo desde la base",
    story:
      "Como cliente, quiero ver productos y precios actualizados, para saber qué puedo comprar hoy.",
    criteria: [
      "Los cambios se ven sin volver a publicar la tienda",
      "Ya no aparecen productos de ejemplo",
    ],
    priority: "alta",
    status: "done",
  },
  {
    code: "HU-07",
    sprint: "S1",
    title: "Stock y productos agotados",
    story: "Como cliente, quiero saber si un producto está agotado, para no pedir algo que no hay.",
    criteria: ["Stock por variante", "Una variante agotada no se puede agregar al carrito"],
    priority: "alta",
    status: "done",
  },
  {
    code: "HU-08",
    sprint: "S1",
    title: "Cargar el inventario real",
    story: "Como dueño, quiero cargar mis productos iniciales, para abrir con el catálogo completo.",
    criteria: ["Todos los productos de apertura tienen foto, precio y stock"],
    priority: "alta",
    status: "doing",
  },
  {
    code: "HU-09",
    sprint: "S2",
    title: "Datos de entrega",
    story:
      "Como cliente, quiero indicar mi contacto y dirección, para recibir mi compra sin crear una cuenta.",
    criteria: [
      "Nombre, teléfono, comuna, dirección y forma de entrega",
      "Número de departamento y entrega en conserjería, opcionales",
      "Avisa qué dato falta o está mal",
    ],
    priority: "alta",
    status: "done",
  },
  {
    code: "HU-10",
    sprint: "S2",
    title: "Enviar el pedido por WhatsApp",
    story:
      "Como cliente, quiero enviar mi pedido por WhatsApp, para confirmarlo directamente con la tienda.",
    criteria: ["El mensaje incluye productos, variantes, cantidades, total y datos de entrega"],
    priority: "alta",
    status: "done",
  },
  {
    code: "HU-11",
    sprint: "S2",
    title: "Pedidos guardados con número",
    story:
      "Como dueño, quiero que cada pedido quede guardado, para no perderlo si el cliente no envía el mensaje.",
    criteria: [
      "Cada pedido tiene un número",
      "El total se calcula en la base, no en el navegador",
      "El cliente recibe una confirmación escrita con el detalle del pedido",
    ],
    priority: "alta",
    status: "done",
  },
  {
    code: "HU-12",
    sprint: "S2",
    title: "Seguimiento de pedidos",
    story:
      "Como dueño, quiero ver los pedidos y cambiar su estado, para saber cuáles cobrar y despachar.",
    criteria: [
      "Nuevo, confirmado, pagado, despachado y cancelado",
      "Confirmar un pedido descuenta el stock",
      "Avisa cuántos pedidos nuevos hay",
      "Muestra qué comprar en AliExpress y guarda el código de seguimiento",
    ],
    priority: "alta",
    status: "done",
  },
  {
    code: "HU-13",
    sprint: "S2",
    title: "Quitar el registro y el pago simulados",
    story: "Como cliente, quiero un proceso de compra real, para no encontrar pasos de demostración.",
    criteria: ["Se compra como invitado", "No quedan textos de compra de ejemplo"],
    priority: "media",
    status: "done",
  },
  {
    code: "HU-14",
    sprint: "S3",
    title: "Costos de despacho",
    story: "Como cliente, quiero saber cuánto cuesta el envío a mi comuna, para decidir antes de pedir.",
    criteria: ["Zonas y costos reales definidos", "El total del pedido incluye el envío"],
    priority: "alta",
    status: "done",
  },
  {
    code: "HU-15",
    sprint: "S3",
    title: "Pago por transferencia",
    story: "Como cliente, quiero recibir los datos para transferir, para pagar mi pedido confirmado.",
    criteria: ["Los datos bancarios se envían por WhatsApp y no se publican en la tienda"],
    priority: "alta",
    status: "done",
  },
  {
    code: "HU-16",
    sprint: "S3",
    title: "Políticas de la tienda",
    story:
      "Como cliente, quiero leer las políticas de cambio, despacho y privacidad, para comprar tranquilo.",
    criteria: [
      "10 días para devolver desde que se recibe el producto",
      "Garantía legal de 6 meses por fallas",
      "Datos del vendedor: nombre o empresa, RUT, domicilio y contacto",
      "Publicadas y enlazadas en el pie de la tienda",
      "Revisadas según la ley chilena",
    ],
    priority: "alta",
    status: "doing",
  },
  {
    code: "HU-17",
    sprint: "S3",
    title: "Prueba completa en teléfonos",
    story: "Como dueño, quiero probar una compra en iPhone y Android, para abrir sin errores.",
    criteria: ["Un pedido completo en cada teléfono, desde el catálogo hasta WhatsApp"],
    priority: "alta",
    status: "doing",
  },
  {
    code: "HU-18",
    sprint: "S3",
    title: "Dominio propio y Google",
    story: "Como cliente, quiero encontrar la tienda por su nombre, para volver a comprar.",
    criteria: ["Dominio conectado", "La tienda permite aparecer en buscadores"],
    priority: "media",
    status: "todo",
  },
  {
    code: "HU-19",
    sprint: "S3",
    title: "Copias de seguridad",
    story: "Como dueño, quiero respaldar productos y pedidos, para recuperarme si algo falla.",
    criteria: ["Plan de pago de la base de datos activo antes de abrir", "Una restauración probada"],
    priority: "alta",
    status: "doing",
  },
  {
    code: "HU-23",
    sprint: "S3",
    title: "Atención por WhatsApp",
    story:
      "Como cliente, quiero escribir a la tienda por WhatsApp, para resolver dudas antes de comprar.",
    criteria: [
      "Botón visible en toda la tienda",
      "Muestra el horario: lunes a viernes, de 10:00 a 19:00",
    ],
    priority: "alta",
    status: "done",
  },
  {
    code: "HU-24",
    sprint: "S3",
    title: "Medir los anuncios de Meta",
    story: "Como dueño, quiero saber qué anuncios traen pedidos, para invertir en los que funcionan.",
    criteria: [
      "El píxel de la cuenta publicitaria registra visitas, carros y pedidos",
      "Solo mide si el visitante lo permite",
    ],
    priority: "media",
    status: "doing",
  },
  {
    code: "HU-20",
    sprint: "D",
    title: "Pago en línea con Mercado Pago",
    story: "Como cliente, quiero pagar en la tienda, para cerrar mi compra al instante.",
    criteria: ["El pago confirmado actualiza el pedido y el stock"],
    priority: "media",
    status: "todo",
  },
  {
    code: "HU-21",
    sprint: "D",
    title: "Cuentas de cliente",
    story: "Como cliente, quiero una cuenta, para ver mis compras anteriores.",
    criteria: ["Registro real y recuperación de contraseña"],
    priority: "baja",
    status: "todo",
  },
  {
    code: "HU-22",
    sprint: "D",
    title: "Cupones de descuento",
    story: "Como dueño, quiero crear cupones, para hacer promociones.",
    criteria: ["Con fecha de término y límite de usos"],
    priority: "baja",
    status: "todo",
  },
]

/** `base` es el estado del plan cuando se hizo el cambio: si el plan avanza después, manda el plan. */
type Change = { status: Stage; base: Stage }
export type Saved = { added: Story[]; changes: Record<string, Change> }
export const nothing: Saved = { added: [], changes: {} }

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object"
const text = (v: unknown, max: number) => typeof v === "string" && v.length <= max
const isStage = (v: unknown): v is Stage => typeof v === "string" && Object.hasOwn(states, v)
export const isOwn = (story: Pick<Story, "code">) => story.code.startsWith("N-")
export const validStory = (v: unknown): v is Story =>
  isRecord(v) &&
  typeof v.code === "string" &&
  /^N-\d{2,4}$/.test(v.code) &&
  sprints.some((s) => s.id === v.sprint) &&
  text(v.title, 100) &&
  !!(v.title as string).trim() &&
  text(v.story, 500) &&
  Array.isArray(v.criteria) &&
  v.criteria.every((c) => text(c, 500)) &&
  typeof v.priority === "string" &&
  Object.hasOwn(priorities, v.priority) &&
  isStage(v.status)
export function parse(raw: string | null): Saved {
  try {
    const data: unknown = JSON.parse(raw ?? "null")
    if (!isRecord(data)) return nothing
    const added = Array.isArray(data.added) ? data.added.filter(validStory) : []
    const changes = Object.entries(isRecord(data.changes) ? data.changes : {}).filter(
      (entry): entry is [string, Change] =>
        isRecord(entry[1]) && isStage(entry[1].status) && isStage(entry[1].base),
    )
    return {
      added: [...new Map(added.map((s) => [s.code, s])).values()],
      changes: Object.fromEntries(changes),
    }
  } catch {
    return nothing
  }
}
export const storiesOf = ({ added, changes }: Saved): Story[] => [
  ...plan.map((s) => {
    const change = changes[s.code]
    return change?.base === s.status ? { ...s, status: change.status } : s
  }),
  ...added,
]
export function setStatus(saved: Saved, code: string, status: Stage): Saved {
  const base = plan.find((s) => s.code === code)?.status
  if (!base) return { ...saved, added: saved.added.map((s) => (s.code === code ? { ...s, status } : s)) }
  return { ...saved, changes: { ...saved.changes, [code]: { status, base } } }
}
/** Agrega la HU o reemplaza la que tenga el mismo código. */
export const put = (saved: Saved, story: Story): Saved => ({
  ...saved,
  added: saved.added.some((s) => s.code === story.code)
    ? saved.added.map((s) => (s.code === story.code ? story : s))
    : [...saved.added, story],
})
export const drop = (saved: Saved, code: string): Saved => ({
  ...saved,
  added: saved.added.filter((s) => s.code !== code),
})
export const nextCode = ({ added }: Saved) =>
  "N-" + String(Math.max(0, ...added.map((s) => Number(s.code.slice(2)))) + 1).padStart(2, "0")
export const progress = (stories: Story[]) =>
  stories.length
    ? Math.round((100 * stories.filter((s) => s.status === "done").length) / stories.length)
    : 0
/** Texto para pasar las HU propias al plan del proyecto. */
export const asText = (stories: Story[]) =>
  stories
    .map((s) =>
      [
        `${s.code} · ${s.title}`,
        `Sprint: ${sprints.find((x) => x.id === s.sprint)!.name} | Prioridad: ${priorities[s.priority]} | Estado: ${states[s.status]}`,
        s.story,
        ...s.criteria.map((c) => "- " + c),
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n\n")
/** Las tareas propias del tablero anterior pasan a ser HU, para no perderlas. */
export function fromOldBoard(raw: string | null): Saved {
  try {
    const rows: unknown = JSON.parse(raw ?? "[]")
    return (Array.isArray(rows) ? rows : [])
      .filter((r) => isRecord(r) && /^custom-/.test(String(r.id)))
      .reduce((saved: Saved, r) => {
        const story = {
          code: nextCode(saved),
          sprint: "S1",
          title: String(r.label).slice(0, 100),
          story: "",
          criteria: [],
          priority: "media",
          status: r.status,
        }
        return validStory(story) ? put(saved, story) : saved
      }, nothing)
  } catch {
    return nothing
  }
}
