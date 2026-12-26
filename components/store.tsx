"use client"
import { useEffect, useState } from "react"
import { Dialog } from "@base-ui/react/dialog"
import { PackageOpen, X } from "lucide-react"
import { Button } from "./ui/button"
import {
  categories,
  defaults,
  empty,
  lineKey,
  products,
  readSession,
  setQuantity,
  units,
  type Category,
  type Line,
  type Product,
} from "@/lib/store"
import {
  Collection,
  FilterContent,
  Footer,
  Header,
  Hero,
  Lookbook,
  MenuContent,
  Results,
  SearchContent,
  type Panel,
} from "./catalog"
import { Bag, Checkout, Detail, Empty, PaymentResult } from "./commerce"
const titles: Record<Panel, string> = {
  menu: "Menú",
  search: "Buscar",
  bag: "Tu carrito",
  checkout: "Resumen de compra",
  filters: "Filtros",
  brand: "Premium Store Max",
  shipping: "Envíos",
  returns: "Cambios",
  lookbook: "Inspiración",
  likes: "Favoritos",
  payment: "Estado del pago",
}
const articles = {
  brand: (
    <>
      <p>
        Premium Store Max reúne productos para el día a día en una sola tienda.
        Explora distintas categorías y encuentra lo que necesitas, todo desde un único catálogo.
      </p>
      <p className="sub">Vista previa del comercio online de Premium Store Max.</p>
    </>
  ),
  shipping: (
    <p>
      En esta demostración, el envío dentro de Chile se estima en $3.990 y es gratis desde $80.000. No se
      realizan despachos reales.
    </p>
  ),
  returns: (
    <p>
      Durante la vista previa puedes quitar productos y ajustar las variantes y cantidades desde el carrito. La política de
      cambios y devoluciones se publicará antes de abrir las ventas.
    </p>
  ),
}
export function Store() {
  const [panel, open] = useState<Panel | { product: Product; model: boolean } | null>(null)
  const [session, setSession] = useState(empty)
  const [ready, setReady] = useState(false)
  const [demo, setDemo] = useState(false)
  const [category, choose] = useState<Category>(categories[0])
  const [filters, apply] = useState(defaults)
  const { bag, likes } = session
  useEffect(() => {
    setSession(readSession())
    try { setDemo(localStorage.getItem("premium-max.demo") === "yes") } catch {}
    setReady(true)
    if (new URLSearchParams(location.search).has("retorno")) open("payment")
  }, [])
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem("premium-max.v1", JSON.stringify(session))
      } catch {
        /* El almacenamiento puede estar bloqueado. */
      }
  }, [ready, session])
  const enableDemo = () => {
    setDemo(true)
    try { localStorage.setItem("premium-max.demo", "yes") } catch {}
  }
  const disableDemo = () => {
    setDemo(false)
    open(null)
    try { localStorage.removeItem("premium-max.demo") } catch {}
  }
  const close = () => {
    if (panel === "payment") history.replaceState({}, "", "/")
    open(null)
  }
  const browse = (c: Category) => {
    close()
    choose(c)
    apply(defaults)
    requestAnimationFrame(() => document.getElementById("coleccion")?.scrollIntoView())
  }
  const view = (product: Product, model = false) => {
    enableDemo()
    open({ product, model })
  }
  const save = (id: string) =>
    setSession((s) => ({
      ...s,
      likes: s.likes.includes(id) ? s.likes.filter((v) => v !== id) : [...s.likes, id],
    }))
  const update = (line: Line, n: number) =>
    setSession((s) => ({ ...s, bag: setQuantity(s.bag, line, n) }))
  const add = (line: Line) => {
    const found = bag.find((l) => lineKey(l) === lineKey(line))
    update(line, (found?.quantity ?? 0) + 1)
    open("bag")
  }
  const listProps = { likes, save, view }
  const preview = () => { enableDemo(); browse("Todo") }
  const all = () => browse("Todo")
  const content = () => {
    if (!panel) return null
    if (typeof panel !== "string")
      return (
        <Detail
          key={panel.product.id}
          product={panel.product}
          start3D={panel.model}
          add={add}
          save={save}
          likes={likes}
          bag={bag}
        />
      )
    if (!demo && ["likes", "bag", "checkout", "search", "filters", "lookbook"].includes(panel))
      return <div className="empty"><PackageOpen size={44}/><p>El inventario real aún no está cargado.</p><Button className="action" onClick={preview}>Explorar catálogo de muestra</Button></div>
    switch (panel) {
      case "likes":
        return likes.length ? (
          <Results {...listProps} items={products.filter((p) => likes.includes(p.id))} />
        ) : (
          <Empty favorites browse={all} />
        )
      case "bag":
        return <Bag bag={bag} update={update} proceed={() => open("checkout")} browse={all} />
      case "checkout":
        return <Checkout bag={bag} back={() => open("bag")} />
      case "payment":
        return <PaymentResult back={close} />
      case "search":
        return <SearchContent {...listProps} />
      case "filters":
        return (
          <FilterContent
            filters={filters}
            apply={(f) => {
              apply(f)
              close()
            }}
            category={category}
          />
        )
      case "menu":
        return <MenuContent open={open} browse={browse} likeCount={likes.length} />
      case "lookbook":
        return <Lookbook view={view} />
      default:
        return <div className="article">{articles[panel]}</div>
    }
  }
  const detail = !!panel && typeof panel === "object"
  const title = detail ? panel.product.name : panel ? titles[panel] : ""
  return (
    <div id="inicio">
      <Header quantity={demo ? units(bag) : 0} likeCount={demo ? likes.length : 0} open={open} browse={browse} />
      <main>
        <Hero browse={demo ? browse : preview} view={view} demo={demo}/>
        {demo ? <>
        <div className="demo-notice" role="status"><span>Catálogo de demostración · Imágenes y precios ilustrativos</span><button onClick={disableDemo}>Volver al catálogo real</button></div>
        <Collection
          category={category}
          choose={choose}
          filters={filters}
          open={open}
          clear={all}
          {...listProps}
        />
        </> : <section id="coleccion" className="collection" aria-label="Catálogo">
          <div className="collection-top"><h2>Explora por categoría</h2></div>
          <div className="warehouse-categories">
            {categories.filter(c => c !== "Todo").map((c, i) => <button key={c} onClick={() => { enableDemo(); browse(c) }}><img src={["/images/audio-pro.webp","/images/lampara.webp","/images/cesta.webp","/images/teclado.webp","/images/organizador.webp"][i]} alt=""/><strong>{c}</strong><span>Ver muestra</span></button>)}
          </div>
          <div className="catalog-empty"><PackageOpen size={30}/><div><h3>Catálogo real pendiente</h3><p>Explora el catálogo de muestra mientras incorporamos el inventario de Premium Store Max.</p></div><Button className="action" onClick={preview}>Explorar catálogo de muestra</Button></div>
        </section>}
      </main>
      <Footer open={open} />
      <Dialog.Root
        open={!!panel}
        onOpenChange={(active) => {
          if (!active) close()
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="veil" />
          <Dialog.Popup
            className={"sheet " + (detail ? "item-sheet" : panel === "lookbook" ? "look-sheet" : "")}
            key={title}
          >
            <div className="sheet-head">
              <Dialog.Title className={detail ? "sr-only" : ""}>{title}</Dialog.Title>
              <Dialog.Close className="icon" aria-label="Cerrar">
                <X />
              </Dialog.Close>
            </div>
            <div className="sheet-content">{content()}</div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
