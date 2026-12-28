"use client"
import { useEffect, useRef, useState } from "react"
import { Dialog } from "@base-ui/react/dialog"
import {
  addLines,
  addedTo,
  byId,
  checkAccount,
  defaultLine,
  empty,
  products,
  readSession,
  removeLines,
  setQuantity,
  type Account,
  type AccountErrors,
  type Line,
} from "@/lib/store"
import {
  Categories,
  Detail,
  Faq,
  Footer,
  Header,
  Hero,
  Products,
  Sets,
  Shipping,
  type Tab,
} from "./catalog"
import { Dock, fly } from "./cart"
import { Bag, Checkout, PaymentResult, Register, RegisterForm, Steps } from "./commerce"
const titles = {
  bag: "Tu carro",
  register: "Crea tu cuenta",
  welcome: "Tu cuenta está lista",
  checkout: "Revisa tu compra",
  done: "Compra de ejemplo lista",
  payment: "Estado del pago",
}
type Panel = keyof typeof titles
const stepOf: Partial<Record<Panel, string>> = { bag: "Carro", register: "Registro", checkout: "Pago" }
const blank: Account = { nombre: "", correo: "", region: "", clave: "" }
export function Store() {
  // `panel` se conserva al cerrar para que el contenido no cambie durante la salida.
  const [panel, setPanel] = useState<Panel>("bag")
  const [isOpen, setOpen] = useState(false)
  // La compra va en un panel lateral por pasos; la cuenta y el estado del pago, en una ventana centrada.
  const [buying, setBuying] = useState(false)
  const [added, setAdded] = useState<Line[]>([])
  const [notice, setNotice] = useState(false)
  const [session, setSession] = useState(empty)
  const [ready, setReady] = useState(false)
  const [tab, setTab] = useState<Tab>("Todo")
  const [query, setQuery] = useState("")
  const [selected, select] = useState(products[0].id)
  const [form, setForm] = useState(blank)
  const [errors, setErrors] = useState<AccountErrors>({})
  const [busy, setBusy] = useState(false)
  const [user, setUser] = useState("")
  const closeButton = useRef<HTMLButtonElement>(null)
  const cart = useRef<HTMLButtonElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const noticeTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  // Lo que sigue al registro depende de lo que esté abierto cuando termina, no cuando empieza.
  const after = useRef<Panel | null>(null)
  const { bag, likes } = session
  const open = (next: Panel) => {
    setPanel(next)
    setOpen(true)
    setNotice(false)
  }
  useEffect(() => {
    setSession(readSession())
    setReady(true)
    if (new URLSearchParams(location.search).has("retorno")) open("payment")
    return () => {
      clearTimeout(timer.current)
      clearTimeout(noticeTimer.current)
    }
  }, [])
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem("premium-max.v1", JSON.stringify(session))
      } catch {
        /* El almacenamiento puede estar bloqueado. */
      }
  }, [ready, session])
  useEffect(() => {
    if (isOpen) closeButton.current?.focus({ preventScroll: true })
  }, [isOpen, panel])
  const close = () => {
    if (panel === "payment") history.replaceState({}, "", "/")
    after.current = null
    setOpen(false)
  }
  const openAccount = () => {
    after.current = "welcome"
    setBuying(false)
    open(user ? "welcome" : "register")
  }
  const openBag = () => {
    after.current = null
    setBuying(true)
    open("bag")
  }
  const proceed = () => {
    after.current = "checkout"
    setBuying(true)
    open(user ? "checkout" : "register")
  }
  const change = (key: keyof Account, value: string) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }
  // Registro de demostración: no hay servidor de cuentas y la contraseña se descarta al terminar.
  const submit = () => {
    if (busy) return
    const found = checkAccount(form)
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    timer.current = setTimeout(() => {
      setBusy(false)
      setUser(form.nombre.trim().split(/\s+/)[0])
      setForm((f) => ({ ...f, clave: "" }))
      if (after.current) open(after.current)
    }, 900)
  }
  const save = (id: string) =>
    setSession((s) => ({
      ...s,
      likes: s.likes.includes(id) ? s.likes.filter((v) => v !== id) : [...s.likes, id],
    }))
  const update = (line: Line, n: number) =>
    setSession((s) => ({ ...s, bag: setQuantity(s.bag, line, n) }))
  const put = (lines: Line[]) => setSession((s) => ({ ...s, bag: addLines(s.bag, lines) }))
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
  const account = user ? "Hola, " + user : "Registrarse"
  const formProps = { form, errors, busy, change, submit }
  const content = {
    bag: () => (
      <Bag
        bag={bag}
        update={update}
        add={(product) => put([defaultLine(product)])}
        close={close}
        proceed={proceed}
        registered={!!user}
      />
    ),
    register: () => <RegisterForm {...formProps} />,
    welcome: () => (
      <div className="pcol">
        <p>Hola, {user}. Ya puedes comprar con tu cuenta.</p>
        <button type="button" className="go press" onClick={close}>
          Ver productos
        </button>
      </div>
    ),
    checkout: () => (
      <Checkout
        bag={bag}
        region={form.region || "Todo Chile"}
        mail={form.correo}
        done={() => {
          setSession((s) => ({ ...s, bag: [] }))
          open("done")
        }}
      />
    ),
    done: () => (
      <div className="pcol">
        <p>Así se verá el final de la compra. No se cobró nada y no se enviará ningún producto.</p>
        <button type="button" className="go press" onClick={close}>
          Volver a la tienda
        </button>
      </div>
    ),
    payment: () => <PaymentResult back={close} />,
  }
  return (
    <div className="pg">
      <a className="skip" href="#productos">
        Saltar al catálogo
      </a>
      <Header account={account} openAccount={openAccount} />
      <main>
        <Hero account={account} openAccount={openAccount} />
        <Categories
          pick={(c) => {
            setTab(c)
            setQuery("")
          }}
        />
        <Products
          tab={tab}
          pick={setTab}
          query={query}
          search={setQuery}
          likes={likes}
          save={save}
          bag={bag}
          add={add}
          update={update}
          view={select}
        />
        <Detail
          product={byId(selected)!}
          view={select}
          bag={bag}
          region={form.region}
          add={add}
          buyNow={(line) => {
            put([line])
            proceed()
          }}
          openBag={openBag}
        />
        <Sets bag={bag} add={add} />
        <Shipping region={form.region} choose={(r) => change("region", r)} />
        <Register user={user} {...formProps} />
        <Faq />
      </main>
      <Footer />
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
          <Dialog.Viewport className={buying ? "dlg side" : "dlg"}>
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
              {buying && stepOf[panel] && <Steps now={stepOf[panel]} registered={!!user} />}
              {content[panel]()}
              {buying && (panel === "register" || panel === "checkout") && (
                <button type="button" className="lnk" onClick={openBag}>
                  Volver al carro
                </button>
              )}
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
