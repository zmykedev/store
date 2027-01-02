"use client"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { Dialog } from "@base-ui/react/dialog"
import { ChevronDown, Copy, Pencil, Plus, Trash2, X } from "lucide-react"
import {
  asText,
  drop,
  fromOldBoard,
  inMvp,
  isOwn,
  nextCode,
  nothing,
  parse,
  priorities,
  progress,
  put,
  setStatus,
  sprints,
  states,
  storiesOf,
  type Priority,
  type Saved,
  type SprintId,
  type Stage,
  type Story,
} from "@/lib/mvp"
import quality from "@/lib/quality.json"
import { Logo } from "./brand"
const key = "premium-max.mvp.v1"
const read = () => {
  const raw = localStorage.getItem(key)
  return raw === null ? fromOldBoard(localStorage.getItem("premium-max.plan.v1")) : parse(raw)
}
const order: Stage[] = ["doing", "todo", "done"]

function StoryForm({ story, save }: { story: Story; save: (story: Story) => void }) {
  const [draft, set] = useState({ ...story, criteria: story.criteria.join("\n") })
  const [error, fail] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!draft.title.trim()) return fail(true)
    save({
      ...draft,
      title: draft.title.trim(),
      story: draft.story.trim(),
      criteria: draft.criteria
        .split("\n")
        .map((c) => c.trim())
        .filter(Boolean),
    })
  }
  return (
    <form className="form" onSubmit={submit} noValidate>
      <label className="fld">
        <span>Título</span>
        <input
          value={draft.title}
          maxLength={100}
          aria-invalid={error}
          onChange={(e) => {
            set({ ...draft, title: e.target.value })
            fail(false)
          }}
        />
        {error && (
          <span className="err" role="alert">
            Escribe un título.
          </span>
        )}
      </label>
      <label className="fld">
        <span>Historia</span>
        <textarea
          rows={3}
          maxLength={500}
          placeholder="Como cliente, quiero…, para…"
          value={draft.story}
          onChange={(e) => set({ ...draft, story: e.target.value })}
        />
      </label>
      <label className="fld">
        <span>Criterios de aceptación, uno por línea</span>
        <textarea
          rows={3}
          maxLength={500}
          value={draft.criteria}
          onChange={(e) => set({ ...draft, criteria: e.target.value })}
        />
      </label>
      <div className="pair">
        <label className="fld">
          <span>Sprint</span>
          <select
            value={draft.sprint}
            onChange={(e) => set({ ...draft, sprint: e.target.value as SprintId })}
          >
            {sprints.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="fld">
          <span>Prioridad</span>
          <select
            value={draft.priority}
            onChange={(e) => set({ ...draft, priority: e.target.value as Priority })}
          >
            {Object.entries(priorities).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button type="submit" className="go press">
        Guardar HU
      </button>
    </form>
  )
}
function Card({
  story: s,
  move,
  edit,
  remove,
}: {
  story: Story
  move: (status: Stage) => void
  edit: () => void
  remove: () => void
}) {
  const [sure, ask] = useState(false)
  return (
    <li className="hu">
      <details>
        <summary>
          <ChevronDown size={18} />
          <span className="hu-code">{s.code}</span>
          <span className="hu-title">{s.title}</span>
          <span className={"hu-priority " + s.priority}>{priorities[s.priority]}</span>
        </summary>
        <div className="hu-body">
          {s.story && <p>{s.story}</p>}
          {s.criteria.length > 0 && (
            <>
              <h4>Criterios de aceptación</h4>
              <ul>
                {s.criteria.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </>
          )}
          {isOwn(s) && (
            <div className="hu-actions">
              <button type="button" onClick={edit}>
                <Pencil size={16} /> Editar
              </button>
              <button
                type="button"
                onClick={() => (sure ? remove() : ask(true))}
                onBlur={() => ask(false)}
              >
                <Trash2 size={16} /> {sure ? "Confirmar borrado" : "Borrar"}
              </button>
            </div>
          )}
        </div>
      </details>
      <div className={"task-status " + s.status}>
        <select
          aria-label={"Estado de " + s.code}
          value={s.status}
          onChange={(e) => move(e.target.value as Stage)}
        >
          {Object.entries(states).map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>
        <ChevronDown size={16} />
      </div>
    </li>
  )
}
export function Board() {
  const [saved, set] = useState<Saved>(nothing)
  const [draft, setDraft] = useState<Story | null>(null)
  const [open, setOpen] = useState(false)
  // Cada apertura empieza con un formulario nuevo, aunque el anterior aún se esté cerrando.
  const [opening, count] = useState(0)
  const [notice, tell] = useState("")
  const popup = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const load = () => {
      try {
        set(read())
      } catch {
        tell("Este navegador bloquea el guardado: los cambios se perderán al cerrar.")
      }
    }
    load()
    // Otra pestaña guardó cambios.
    const sync = (e: StorageEvent) => e.key === key && load()
    window.addEventListener("storage", sync)
    return () => window.removeEventListener("storage", sync)
  }, [])
  const update = (next: Saved) => {
    set(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
      tell("")
    } catch {
      tell("No se pudo guardar en este navegador: los cambios se perderán al cerrar.")
    }
  }
  const stories = storiesOf(saved)
  const mvp = stories.filter(inMvp)
  const edit = (story: Story) => {
    setDraft(story)
    count((n) => n + 1)
    setOpen(true)
  }
  const create = (sprint: SprintId) =>
    edit({
      code: nextCode(saved),
      sprint,
      title: "",
      story: "",
      criteria: [],
      priority: "media",
      status: "todo",
    })
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(asText(saved.added))
      tell("HU copiadas. Pégalas en el chat para sumarlas al plan del proyecto.")
    } catch {
      tell("No se pudieron copiar. Abre cada HU y copia su texto.")
    }
  }
  return (
    <>
      <header className="board-nav">
        <Logo />
        <a href="/">Ver tienda</a>
      </header>
      <main className="board">
        <h1>Plan del MVP</h1>
        <p className="lead">Una tienda con catálogo real que recibe pedidos por WhatsApp.</p>
        <div className="progress-row">
          <b>{progress(mvp)} %</b>
          <span>
            {mvp.filter((s) => s.status === "done").length} de {mvp.length} HU listas
          </span>
        </div>
        <progress max={100} value={progress(mvp)} aria-label="Avance del MVP" />
        <div className="board-actions">
          <button type="button" className="go press" onClick={() => create("S1")}>
            <Plus size={20} /> Agregar HU
          </button>
          {saved.added.length > 0 && (
            <button type="button" className="line2 press" onClick={copy}>
              <Copy size={18} /> Copiar mis HU
            </button>
          )}
        </div>
        <p className="note" role="status">
          {notice || "Las HU que agregas y los estados que cambias se guardan solo en este navegador."}
        </p>
        {sprints.map((sprint) => {
          const items = stories.filter((s) => s.sprint === sprint.id)
          return (
            <section key={sprint.id} aria-label={sprint.name}>
              <div className="phase-title">
                <div>
                  <h2>{sprint.name}</h2>
                  <p>{sprint.goal}</p>
                </div>
                <b>
                  {items.filter((s) => s.status === "done").length} / {items.length}
                </b>
              </div>
              <ul>
                {order.flatMap((stage) =>
                  items
                    .filter((s) => s.status === stage)
                    .map((s) => (
                      <Card
                        key={s.code}
                        story={s}
                        move={(status) => update(setStatus(saved, s.code, status))}
                        edit={() => edit(s)}
                        remove={() => update(drop(saved, s.code))}
                      />
                    )),
                )}
              </ul>
              <button
                type="button"
                className="add-here"
                aria-label={"Agregar HU a " + sprint.name}
                onClick={() => create(sprint.id)}
              >
                <Plus size={18} /> Agregar HU
              </button>
            </section>
          )
        })}
        <p className="note quality">
          Calidad del código: {quality.tests} pruebas aprobadas y {quality.lines.toLocaleString("es-CL")}{" "}
          % de líneas cubiertas.
        </p>
      </main>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className="scrim" />
          <Dialog.Viewport className="dlg">
            <Dialog.Popup
              className="panel"
              ref={popup}
              initialFocus={() => popup.current?.querySelector<HTMLInputElement>("form input")}
            >
              <div className="ptop">
                <Dialog.Title className="ptit">
                  {stories.some((s) => s.code === draft?.code) ? "Editar" : "Nueva"} HU {draft?.code}
                </Dialog.Title>
                <Dialog.Close className="x press" aria-label="Cerrar">
                  <X size={20} />
                </Dialog.Close>
              </div>
              {draft && (
                <StoryForm
                  key={opening}
                  story={draft}
                  save={(story) => {
                    update(put(saved, story))
                    setOpen(false)
                  }}
                />
              )}
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
