"use client"
import { useEffect, useState } from "react"
import { ChevronDown, Plus, Trash2 } from "lucide-react"
import { combine, plan, progress, states, validTask, type Stage, type Task } from "@/lib/tasks"
import quality from "@/lib/quality.json"
import { Logo, Mark } from "./brand"
import { Button } from "./ui/button"
const localKey = "premium-max.plan.v1"
function localTasks() {
  try {
    return combine(JSON.parse(localStorage.getItem(localKey) || "[]"))
  } catch {
    return plan
  }
}
export function Board() {
  const [tasks, set] = useState(plan)
  const [status, sync] = useState<"loading" | "online" | "local" | "saving" | "error">("loading")
  const [label, change] = useState("")
  const busy = status === "loading" || status === "saving"
  useEffect(() => {
    const controller = new AbortController()
    fetch("/api/tasks", { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error()
        set(combine(await r.json()))
        sync("online")
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          set(localTasks())
          sync("local")
        }
      })
    return () => controller.abort()
  }, [])
  const save = async (task: Task, remove = false) => {
    if (!validTask(task) || busy) return
    const updated = remove ? tasks.filter((t) => t.id !== task.id) : combine([...tasks, task])
    try {
      if (status === "local") {
        localStorage.setItem(localKey, JSON.stringify(updated))
      } else {
        sync("saving")
        const r = await fetch("/api/tasks", {
          method: remove ? "DELETE" : "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(task),
        })
        if (!r.ok) throw new Error()
        sync("online")
      }
      set(updated)
      if (!tasks.some((t) => t.id === task.id)) change("")
    } catch {
      sync("error")
    }
  }
  const done = tasks.filter((t) => t.status === "done").length
  return (
    <>
      <header className="board-nav">
        <Logo />
        <a href="/">Ver tienda</a>
      </header>
      <main className="board">
        <p className="eyebrow">
          <Mark /> PREMIUM STORE MAX
        </p>
        <h1>Plan de lanzamiento</h1>
        <div className="progress-row">
          <b>{progress(tasks)} %</b>
          <span>
            {done} de {tasks.length} tareas listas
          </span>
        </div>
        <progress max={tasks.length} value={done} aria-label="Progreso del proyecto" />
        <div className="note" role="status">
          {
            {
              loading: "Cargando tareas…",
              online: "Cambios guardados en tu cuenta",
              saving: "Guardando…",
              local: "Sin conexión al tablero. Los cambios se guardan solo en este navegador.",
              error: "No se pudo guardar el cambio. Vuelve a intentarlo.",
            }[status]
          }
        </div>
        <details className="quality">
          <summary>
            {quality.tests} pruebas aprobadas · {quality.lines.toLocaleString("es-CL")} % de líneas
            cubiertas <ChevronDown size={18} />
          </summary>
          <p>Último informe de Vitest. El mínimo exigido es 80 % en cada métrica.</p>
          <dl>
            {[
              ["Líneas", quality.lines],
              ["Ramas", quality.branches],
              ["Funciones", quality.functions],
              ["Sentencias", quality.statements],
            ].map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value.toLocaleString("es-CL")} %</dd>
              </div>
            ))}
          </dl>
        </details>
        <form
          className="todo-form"
          onSubmit={(e) => {
            e.preventDefault()
            void save({
              id: "custom-" + crypto.randomUUID(),
              label: label.trim(),
              phase: "Mis tareas",
              status: "todo",
            })
          }}
        >
          <input
            aria-label="Nueva tarea"
            placeholder="Nueva tarea para el proyecto"
            value={label}
            maxLength={140}
            onChange={(e) => change(e.target.value)}
          />
          <Button type="submit" className="action" disabled={busy || !label.trim()}>
            <Plus />
            Agregar
          </Button>
        </form>
        {[...new Set(tasks.map((t) => t.phase))].map((phase) => {
          const rows = tasks.filter((t) => t.phase === phase)
          return (
            <section key={phase}>
              <div className="phase-title">
                <h2>{phase}</h2>
                <b>
                  {rows.filter((r) => r.status === "done").length} / {rows.length}
                </b>
              </div>
              {rows.map((t) => (
                <div key={t.id} className="task-row">
                  <span>{t.label}</span>
                  <div className={"task-status " + t.status}>
                    <select
                      aria-label={t.label}
                      disabled={busy}
                      value={t.status}
                      onChange={(e) => void save({ ...t, status: e.target.value as Stage })}
                    >
                      {Object.entries(states).map(([key, v]) => (
                        <option key={key} value={key}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={16} />
                  </div>
                  {phase === "Mis tareas" && (
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={"Eliminar " + t.label}
                      className="icon"
                      onClick={() => void save(t, true)}
                    >
                      <Trash2 />
                    </button>
                  )}
                </div>
              ))}
            </section>
          )
        })}
      </main>
    </>
  )
}
