export const states = { todo: "Pendiente", doing: "En curso", done: "Lista" }
export type Stage = keyof typeof states
export type Task = { id: string; label: string; phase: string; status: Stage }
export const plan: Task[] = [
  { id: "brand", label: "Identidad de Premium Store Max y dirección de arte", phase: "Diseño", status: "done" },
  {
    id: "screens",
    label: "Adaptación para móvil, tablet y escritorio",
    phase: "Diseño",
    status: "done",
  },
  { id: "catalog", label: "Catálogo, búsqueda, filtros y favoritos", phase: "Tienda", status: "done" },
  {
    id: "models",
    label: "Visor 3D interactivo de productos seleccionados",
    phase: "Tienda",
    status: "done",
  },
  { id: "bag", label: "Variantes, carrito persistente y resumen en CLP", phase: "Tienda", status: "done" },
  {
    id: "mp",
    label: "Integración de Checkout Pro y validación del pedido en servidor",
    phase: "Pagos",
    status: "done",
  },
  {
    id: "sandbox",
    label: "Configurar credenciales de prueba y verificar el retorno de Mercado Pago",
    phase: "Pagos",
    status: "todo",
  },
  {
    id: "unit",
    label: "Pruebas de aplicación con cobertura mínima de 80 %",
    phase: "Calidad",
    status: "done",
  },
  {
    id: "devices",
    label: "Validación en iPhone, Android y tablet físicos",
    phase: "Calidad",
    status: "todo",
  },
  {
    id: "stock",
    label: "Incorporar inventario real, precios y variantes",
    phase: "Lanzamiento",
    status: "todo",
  },
  {
    id: "freight",
    label: "Definir logística, tarifas y políticas de cambios",
    phase: "Lanzamiento",
    status: "todo",
  },
  {
    id: "live",
    label: "Validar integración de pedidos y preparar apertura comercial",
    phase: "Lanzamiento",
    status: "todo",
  },
]
export function validTask(input: unknown): input is Task {
  if (!input || typeof input !== "object") return false
  const { id, label, status, phase } = input as Task
  return (
    typeof id === "string" &&
    typeof label === "string" &&
    typeof phase === "string" &&
    typeof status === "string" &&
    Object.hasOwn(states, status) &&
    label.trim().length > 0 &&
    label.length <= 140 &&
    (plan.some((t) => t.id === id && t.label === label && t.phase === phase) ||
      (/^custom-[\w-]{1,50}$/.test(id) && phase === "Mis tareas"))
  )
}
export const combine = (rows: Task[]) => [
  ...new Map([...plan, ...rows.filter(validTask)].map((t) => [t.id, t])).values(),
]
export const progress = (tasks: Task[]) =>
  Math.round((100 * tasks.filter((t) => t.status === "done").length) / tasks.length)
