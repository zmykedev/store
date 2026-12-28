import { useEffect, useRef, useState } from "react"
import { Dialog } from "@base-ui/react/dialog"
import {
  addLines,
  addedTo,
  defaultLine,
  empty,
  readSession,
  removeLines,
  setQuantity,
  subtotal,
  type Line,
} from "@/lib/store"
import { blankCustomer, type Customer } from "@/lib/order"
import { shippingFor } from "@/lib/terms"
import { trackLines, trackOrder } from "@/lib/pixel"
import { Dock, fly } from "./cart"
import { Bag, Leave, Steps } from "./commerce"
import { Confirmation, Delivery, type Placed } from "./delivery"
import { useTerms } from "./terms"
const titles = {
  bag: "Tu carro",
  delivery: "¿Dónde lo enviamos?",
  done: "Pedido guardado",
}
type Panel = keyof typeof titles
const stepOf: Record<Panel, string> = { bag: "Carro", delivery: "Entrega", done: "WhatsApp" }
/** Carro y compra como invitado. Lo comparten la tienda y las páginas de producto; el carro vive en el navegador. */
export function useShop(loaded: boolean) {
  // `panel` se conserva al cerrar para que el contenido no cambie durante la salida.
  const [panel, setPanel] = useState<Panel>("bag")
  const [isOpen, setOpen] = useState(false)
  const [added, setAdded] = useState<Line[]>([])
  const [notice, setNotice] = useState(false)
  const [session, setSession] = useState(empty)
  const [ready, setReady] = useState(false)
  // Los datos de entrega no se guardan en el navegador: se pierden al salir de la página.
  const [customer, setCustomer] = useState<Customer>(blankCustomer)
  const [order, setOrder] = useState<Placed>()
  const terms = useTerms()
  const closeButton = useRef<HTMLButtonElement>(null)
  const cart = useRef<HTMLButtonElement>(null)
  const noticeTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const { bag, likes } = session
  const open = (next: Panel) => {
    setPanel(next)
    setOpen(true)
    setNotice(false)
  }
  useEffect(() => {
    // Sin los productos no se puede revisar el carro guardado: leerlo antes lo dejaría vacío.
    if (!loaded) return
    setSession(readSession())
    setReady(true)
    // Otra página o pestaña pudo cambiar el carro: sin releerlo, volver atrás lo pisaría con la copia vieja.
    const reload = () => setSession(readSession())
    const back = (e: PageTransitionEvent) => e.persisted && reload()
    window.addEventListener("storage", reload)
    window.addEventListener("pageshow", back)
    return () => {
      window.removeEventListener("storage", reload)
      window.removeEventListener("pageshow", back)
      clearTimeout(noticeTimer.current)
    }
  }, [loaded])
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem("premium-max.v1", JSON.stringify(session))
      } catch {
        /* El almacenamiento puede estar bloqueado. */
      }
  }, [ready, session])
  useEffect(() => {
    if (!isOpen) return
    closeButton.current?.focus({ preventScroll: true })
    // Cada paso empieza desde arriba, aunque el anterior estuviera desplazado.
    closeButton.current?.closest(".panel")?.scrollTo?.(0, 0)
  }, [isOpen, panel])
  const close = () => setOpen(false)
  const openBag = () => open("bag")
  const proceed = (lines = bag) => {
    trackLines("InitiateCheckout", lines)
    open("delivery")
  }
  const change = <K extends keyof Customer>(key: K, value: Customer[K]) =>
    setCustomer((c) => ({ ...c, [key]: value }))
  const placed = (saved: Placed) => {
    trackOrder(saved.total)
    setOrder(saved)
    setSession((s) => ({ ...s, bag: [] }))
    open("done")
  }
  const sum = subtotal(bag)
  const amounts = {
    subtotal: sum,
    shipping: terms ? shippingFor(sum, customer.region, terms) : null,
  }
  const save = (id: string) =>
    setSession((s) => ({
      ...s,
      likes: s.likes.includes(id) ? s.likes.filter((v) => v !== id) : [...s.likes, id],
    }))
  const update = (line: Line, n: number) =>
    setSession((s) => ({ ...s, bag: setQuantity(s.bag, line, n) }))
  const put = (lines: Line[]) => {
    trackLines("AddToCart", lines)
    setSession((s) => ({ ...s, bag: addLines(s.bag, lines) }))
  }
  const add = (lines: Line[], from: Element) => {
    put(lines)
    setAdded(addedTo(bag, addLines(bag, lines), lines))
    setNotice(true)
    fly(from, cart.current)
    clearTimeout(noticeTimer.current)
    noticeTimer.current = setTimeout(() => setNotice(false), 5000)
  }
  const undo = () => {
    setSession((s) => ({ ...s, bag: removeLines(s.bag, added) }))
    setNotice(false)
    cart.current?.focus({ preventScroll: true })
  }
  return {
    added,
    add,
    amounts,
    bag,
    change,
    cart,
    close,
    closeButton,
    customer,
    isOpen,
    likes,
    notice,
    openBag,
    order,
    panel,
    placed,
    proceed,
    put,
    save,
    terms,
    undo,
    update,
  }
}
/** Carro flotante y paneles de compra. `catalog` es el enlace a los productos cuando la página no los tiene. */
export function Purchase({ shop, catalog }: { shop: ReturnType<typeof useShop>; catalog?: string }) {
  const {
    added,
    amounts,
    bag,
    cart,
    change,
    close,
    closeButton,
    customer,
    isOpen,
    notice,
    openBag,
    order,
    panel,
    placed,
    proceed,
    put,
    terms,
    undo,
    update,
  } = shop
  const content = {
    bag: () => (
      <Bag
        bag={bag}
        update={update}
        add={(product) => put([defaultLine(product)])}
        close={close}
        catalog={catalog}
        proceed={() => proceed()}
        amounts={amounts}
        terms={terms}
      />
    ),
    delivery: () => (
      <Delivery
        bag={bag}
        customer={customer}
        change={change}
        amounts={amounts}
        open={!terms || !!(terms.whatsapp && terms.shipping)}
        placed={placed}
      />
    ),
    done: () =>
      order && (
        <>
          <Confirmation order={order} customer={customer} />
          <Leave href={catalog} close={close} quiet>
            Seguir comprando
          </Leave>
        </>
      ),
  }
  return (
    <>
      <Dock
        bag={bag}
        added={added}
        notice={notice}
        hidden={isOpen}
        undo={undo}
        openBag={openBag}
        cart={cart}
      />
      <Dialog.Root
        open={isOpen}
        onOpenChange={(active) => {
          if (!active) close()
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="scrim" />
          <Dialog.Viewport className="dlg side">
            <Dialog.Popup className="panel" initialFocus={closeButton}>
              <div className="ptop">
                <Dialog.Title className="ptit">{titles[panel]}</Dialog.Title>
                <Dialog.Close ref={closeButton} className="x press" aria-label="Cerrar">
                  <svg
                    aria-hidden="true"
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  >
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </Dialog.Close>
              </div>
              <Steps now={stepOf[panel]} />
              {content[panel]()}
              {panel === "delivery" && (
                <button type="button" className="lnk" onClick={openBag}>
                  Volver al carro
                </button>
              )}
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
