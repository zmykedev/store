/** Datos de la landing de envíos a todo Chile. */
export const CHILE_PAGE = "/envios-a-todo-chile/"

/** Longitud y latitud de cada parada del mapa 3D, sobre tierra y cerca de la capital regional. */
export const capitals = {
  arica: [-70.1, -18.55],
  tarapaca: [-69.95, -20.25],
  antofagasta: [-70.1, -23.6],
  atacama: [-70.15, -27.4],
  coquimbo: [-70.95, -30.1],
  valparaiso: [-71.2, -32.75],
  metropolitana: [-70.7, -33.5],
  ohiggins: [-70.95, -34.25],
  maule: [-71.55, -35.45],
  nuble: [-72, -36.6],
  biobio: [-72.6, -37],
  araucania: [-72.5, -38.75],
  losrios: [-73, -39.9],
  loslagos: [-72.95, -41.4],
  aysen: [-72.4, -45.55],
  magallanes: [-71, -53],
} as const
export type RegionId = keyof typeof capitals
/** De norte a sur. `region` es el nombre en lib/comunas.ts, con el que se guarda el precio del envío. */
export const stops: { id: RegionId; region: string; city: string }[] = [
  { id: "arica", region: "Arica y Parinacota", city: "Arica" },
  { id: "tarapaca", region: "Tarapacá", city: "Iquique" },
  { id: "antofagasta", region: "Antofagasta", city: "Antofagasta" },
  { id: "atacama", region: "Atacama", city: "Copiapó" },
  { id: "coquimbo", region: "Coquimbo", city: "La Serena" },
  { id: "valparaiso", region: "Valparaíso", city: "Valparaíso" },
  { id: "metropolitana", region: "Metropolitana de Santiago", city: "Santiago" },
  { id: "ohiggins", region: "O’Higgins", city: "Rancagua" },
  { id: "maule", region: "Maule", city: "Talca" },
  { id: "nuble", region: "Ñuble", city: "Chillán" },
  { id: "biobio", region: "Biobío", city: "Concepción" },
  { id: "araucania", region: "La Araucanía", city: "Temuco" },
  { id: "losrios", region: "Los Ríos", city: "Valdivia" },
  { id: "loslagos", region: "Los Lagos", city: "Puerto Montt" },
  { id: "aysen", region: "Aysén", city: "Coyhaique" },
  { id: "magallanes", region: "Magallanes", city: "Punta Arenas" },
]

/** Feriados que caen siempre en la misma fecha, como mes-día. Los demás se avisan en el texto. */
const holidays = ["1-1", "5-1", "5-21", "7-16", "8-15", "9-18", "9-19", "11-1", "12-8", "12-25"]
export const isHoliday = (d: Date) => holidays.includes(`${d.getMonth() + 1}-${d.getDate()}`)
const later = (from: Date, days: number) =>
  new Date(from.getFullYear(), from.getMonth(), from.getDate() + days)
const isWeekend = (d: Date) => d.getDay() % 6 === 0
/** El día que se cumplen `days` días hábiles, contados desde el siguiente. */
export function businessDay(from: Date, days: number) {
  let day = later(from, 0)
  while (days > 0) {
    day = later(day, 1)
    if (!isWeekend(day) && !isHoliday(day)) days--
  }
  return day
}
export type CalendarDay = { date: Date; kind: "past" | "today" | "holiday" | "arrives" | "wait" }
/** Los días de semana, de lunes a viernes, desde esta semana hasta la última en que puede llegar. */
export function arrival(now: Date, minDays: number, maxDays: number) {
  const today = later(now, 0)
  const first = businessDay(today, minDays)
  const last = businessDay(today, maxDays)
  const days: CalendarDay[] = []
  // En fin de semana parte el lunes que viene.
  const monday = later(today, isWeekend(today) ? (8 - today.getDay()) % 7 : 1 - today.getDay())
  for (let week = monday; week <= last; week = later(week, 7))
    for (let i = 0; i < 5; i++) {
      const date = later(week, i)
      days.push({
        date,
        kind:
          +date === +today
            ? "today"
            : isHoliday(date)
              ? "holiday"
              : date < today
                ? "past"
                : date >= first && date <= last
                  ? "arrives"
                  : "wait",
      })
    }
  return { first, last, days }
}
