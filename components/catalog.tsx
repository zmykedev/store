import { Suspense, lazy, useEffect, useRef, useState } from "react"
import { Box, Image as Photo } from "lucide-react"
import { Logo } from "./brand"
import { CartIcon, Stepper } from "./cart"
import { features } from "@/lib/features"
import {
  MAX,
  byId,
  canAdd,
  categories,
  defaultLine,
  imageOf,
  money,
  plural,
  products,
  quantityOf,
  regions,
  selectProducts,
  sets,
  sorts,
  units,
  type Category,
  type Line,
  type Product,
  type Sort,
} from "@/lib/store"
import { POLICIES, RETURN_DAYS, deliveryTime, shippingFor } from "@/lib/terms"
import { ShippingFact, useTerms } from "./terms"
const Viewer = lazy(() => import("./three/viewer"))
export type Tab = Category | "Favoritos"
const tabs: Tab[] = [...categories, "Favoritos"]
const altOf = (p: Product) => p.name + ", " + p.color.toLowerCase()
/** Agrega al carro; `from` es el botón, para animar la foto desde ahí. */
export type Add = (lines: Line[], from: Element) => void
type Update = (line: Line, quantity: number) => void

export function Header({ account, openAccount }: { account: string; openAccount: () => void }) {
  return (
    <header className="w head">
      <Logo href="#inicio" />
      <nav aria-label="Principal">
        <a href="#productos">Productos</a>
        <a href="#envio">Envío</a>
        <a href="#preguntas">Preguntas</a>
      </nav>
      <div className="acts">
        <button type="button" className="press ghost" onClick={openAccount}>
          {account}
        </button>
      </div>
    </header>
  )
}
export function Hero({ account, openAccount }: { account: string; openAccount: () => void }) {
  return (
    <section id="inicio" className="w hero">
      <h1>Todo en un solo lugar.</h1>
      <p>
        Tecnología, hogar y esenciales para cada día.
        <br />
        Compra desde cualquier región de Chile.
      </p>
      <div className="cta-row">
        <a className="go press" href="#productos">
          Ver productos
        </a>
        <button type="button" className="press line2" onClick={openAccount}>
          {account}
        </button>
      </div>
      <img
        className="heroimg"
        src="/images/audio-pro.webp"
        width="976"
        height="972"
        fetchPriority="high"
        alt="Audífonos inalámbricos color grafito"
      />
    </section>
  )
}
export function Categories({ pick }: { pick: (category: Category) => void }) {
  return (
    <section className="w sec">
      <h2>¿Qué estás buscando?</h2>
      <div className="cats">
        {categories
          .filter((c) => c !== "Todo")
          .map((c) => {
            const items = selectProducts(c)
            const cover = items[items.length - 1]
            return (
              <a className="cat" href="#productos" key={c} onClick={() => pick(c)}>
                <img className={cover.page && "tinted"} src={imageOf(cover)} alt="" loading="lazy" />
                <b>{c}</b>
                <span>{plural(items.length)}</span>
              </a>
            )
          })}
      </div>
    </section>
  )
}
/** Botón de agregar que pasa a control de cantidad cuando el producto ya está en el carro. */
function CardAction({
  product: p,
  bag,
  add,
  update,
}: {
  product: Product
  bag: Line[]
  add: Add
  update: Update
}) {
  const mine = bag.filter((l) => l.id === p.id)
  const count = units(mine)
  const last = mine.at(-1)
  const box = useRef<HTMLDivElement>(null)
  const swapped = useRef(false)
  // Al cambiar un control por otro, el foco del teclado sigue en la tarjeta.
  useEffect(() => {
    if (swapped.current)
      box.current?.querySelector<HTMLElement>(".more, .buy")?.focus({ preventScroll: true })
    swapped.current = false
  }, [count > 0])
  return (
    <div className="act" ref={box}>
      {last ? (
        <Stepper
          label={p.name}
          value={count}
          suffix="en tu carro"
          less={{
            label: (count === 1 ? "Quitar del carro: " : "Restar uno: ") + p.name,
            act: () => {
              swapped.current = count === 1
              update(last, last.quantity - 1)
            },
          }}
          more={{
            label: "Sumar uno: " + p.name,
            disabled: last.quantity === MAX,
            act: () => update(last, last.quantity + 1),
          }}
        />
      ) : (
        <button
          type="button"
          className="buy press"
          aria-label={"Agregar al carro: " + p.name}
          onClick={(e) => {
            swapped.current = true
            add([defaultLine(p)], e.currentTarget)
          }}
        >
          <CartIcon size={22} />
          Agregar al carro
        </button>
      )}
    </div>
  )
}
export function Products({
  tab,
  pick,
  query,
  search,
  likes,
  save,
  bag,
  add,
  update,
  view,
}: {
  tab: Tab
  pick: (tab: Tab) => void
  query: string
  search: (query: string) => void
  likes: string[]
  save: (id: string) => void
  bag: Line[]
  add: Add
  update: Update
  view: (id: string) => void
}) {
  const [sort, setSort] = useState<Sort>("Destacados")
  const items =
    tab === "Favoritos"
      ? selectProducts("Todo", sort, query).filter((p) => likes.includes(p.id))
      : selectProducts(tab, sort, query)
  return (
    <section id="productos" className="w sec">
      <div className="bar">
        <h2>Productos</h2>
        <div className="tools">
          <input
            className="sel"
            type="search"
            aria-label="Buscar productos"
            placeholder="Buscar productos"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <select
            className="sel"
            aria-label="Ordenar productos"
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
          >
            {sorts.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="tabs" role="group" aria-label="Categorías">
        {tabs.map((t) => (
          <button type="button" className="tab" key={t} aria-pressed={t === tab} onClick={() => pick(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="products">
        {items.map((p) => {
          const liked = likes.includes(p.id)
          return (
            <article className="card" key={p.id}>
              <div className="tile">
                <a
                  className="pic"
                  href={p.page ?? "#producto"}
                  aria-label={"Ver " + p.name}
                  onClick={() => !p.page && view(p.id)}
                >
                  <img src={imageOf(p)} alt={altOf(p)} loading="lazy" />
                </a>
                <button
                  type="button"
                  className="fav"
                  aria-pressed={liked}
                  aria-label={"Favorito: " + p.name}
                  onClick={() => save(p.id)}
                >
                  <svg
                    aria-hidden="true"
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    strokeLinejoin="round"
                  >
                    <path d="M12 20.500S3.500 15.600 3.500 9.300A4.700 4.700 0 0 1 12 6.600a4.700 4.700 0 0 1 8.500 2.700c0 6.300-8.500 11.200-8.500 11.200z" />
                  </svg>
                </button>
              </div>
              <div className="info">
                <h3>{p.name}</h3>
                <span>{p.color}</span>
                <b>{(p.variants ? "Desde " : "") + money(p.price)}</b>
              </div>
              {p.page ? (
                <div className="act">
                  <a className="buy press" href={p.page} aria-label={"Elegir tallas: " + p.name}>
                    Elegir tallas
                  </a>
                </div>
              ) : (
                <CardAction product={p} bag={bag} add={add} update={update} />
              )}
            </article>
          )
        })}
      </div>
      {!items.length && (
        <div className="none">
          <p role="status">
            {tab === "Favoritos" && !query
              ? "Todavía no guardas favoritos. Toca el corazón de un producto."
              : "No encontramos ese producto. Prueba con otra palabra."}
          </p>
          <button
            type="button"
            className="go press"
            onClick={() => {
              pick("Todo")
              search("")
              setSort("Destacados")
            }}
          >
            Ver todos los productos
          </button>
        </div>
      )}
    </section>
  )
}
type Buy = {
  bag: Line[]
  region: string
  add: Add
  buyNow: (line: Line) => void
  openBag: () => void
}
/** Ficha del producto elegido. Se monta con key={product.id} para reiniciar variante, cantidad, zoom y 3D. */
function Sheet({ product: p, bag, region, add, buyNow, openBag }: Buy & { product: Product }) {
  const [size, setSize] = useState(p.sizes[0])
  const [wanted, want] = useState(1)
  const room = MAX - quantityOf(bag, { id: p.id, size, quantity: 1 })
  const full = room === 0
  const quantity = Math.max(1, Math.min(wanted, room))
  const line = { id: p.id, size, quantity }
  const had = units(bag.filter((l) => l.id === p.id))
  return (
    <div className="dt">
      <h2>{p.name}</h2>
      <strong className="big">{money(p.price)}</strong>
      <p>{p.description}</p>
      <div className="opt">
        <span>
          Elegiste: <b>{size}</b>
        </span>
        <div className="vars" role="group" aria-label="Variante">
          {p.sizes.map((s) => (
            <button
              type="button"
              className="var press"
              key={s}
              aria-pressed={s === size}
              onClick={() => setSize(s)}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      <div className="many">
        <span>Cantidad</span>
        <Stepper
          label="Cantidad"
          value={quantity}
          less={{ label: "Restar uno", disabled: quantity === 1, act: () => want(quantity - 1) }}
          more={{ label: "Sumar uno", disabled: quantity >= room, act: () => want(quantity + 1) }}
        />
        {quantity > 1 && (
          <b>
            {quantity} por {money(p.price * quantity)}
          </b>
        )}
      </div>
      {full && (
        <p role="alert" className="err">
          Alcanzaste el límite para este carro.
        </p>
      )}
      <div className="two">
        <button
          type="button"
          className="go press"
          disabled={full}
          onClick={() => {
            buyNow(line)
            want(1)
          }}
        >
          Comprar ahora
        </button>
        <button
          type="button"
          className="line2 press"
          disabled={full}
          onClick={(e) => {
            add([line], e.currentTarget)
            want(1)
          }}
        >
          <CartIcon />
          Agregar al carro
        </button>
      </div>
      {had > 0 && (
        <button type="button" className="lnk" onClick={openBag}>
          Ya tienes {had} en tu carro. Ver carro
        </button>
      )}
      <div className="facts">
        <ShippingFact region={region} />
        <p>
          <b>Cambios y devoluciones</b>
          Tienes {RETURN_DAYS} días desde que lo recibes. <a href={POLICIES}>Ver políticas</a>
        </p>
      </div>
    </div>
  )
}
function Shot({ product: p }: { product: Product }) {
  const [near, zoom] = useState(false)
  const [model, show] = useState(false)
  return (
    <div className="shot">
      {model ? (
        <Suspense
          fallback={
            <div className="loading" role="status">
              Cargando modelo…
            </div>
          }
        >
          <Viewer product={p} />
        </Suspense>
      ) : (
        <>
          <img className={near ? "foto cerca" : "foto"} src={imageOf(p)} alt={altOf(p)} />
          <button type="button" className="zoom press" aria-pressed={near} onClick={() => zoom(!near)}>
            {near ? "Alejar foto" : "Acercar foto"}
          </button>
        </>
      )}
      {features.view3d && p.shape && (
        <button type="button" className="mode press" onClick={() => show(!model)}>
          {model ? <Photo size={18} /> : <Box size={18} />}
          {model ? "Ver foto" : "Ver en 3D"}
        </button>
      )}
    </div>
  )
}
export function Detail({
  product,
  view,
  ...buy
}: Buy & {
  product: Product
  view: (id: string) => void
}) {
  return (
    <section id="producto" className="w sec det" aria-label="Producto elegido">
      <div>
        <Shot key={product.id} product={product} />
        <div className="thumbs" role="group" aria-label="Elegir producto">
          {products
            .filter((p) => !p.page)
            .map((p) => (
              <button
                type="button"
                className="th"
                key={p.id}
                aria-pressed={p.id === product.id}
                aria-label={"Ver " + p.name}
                onClick={() => view(p.id)}
              >
                <img src={imageOf(p)} alt="" loading="lazy" />
              </button>
            ))}
        </div>
      </div>
      <Sheet key={product.id} product={product} {...buy} />
    </section>
  )
}
const priceOf = (items: Product[]) => money(items.reduce((sum, p) => sum + p.price, 0))
export function Sets({ bag, add }: { bag: Line[]; add: Add }) {
  const [home, desk] = [sets.hogar, sets.escritorio].map((ids) => ids.map((id) => byId(id)!))
  const button = (items: Product[]) => {
    const lines = items.map(defaultLine)
    return (
      <button
        type="button"
        className="go press"
        disabled={!lines.some((line) => canAdd(bag, line))}
        onClick={(e) => add(lines, e.currentTarget)}
      >
        Agregar los 3 al carro
      </button>
    )
  }
  return (
    <>
      <section className="w sec hogar">
        <img
          src="/images/set-hogar.webp"
          loading="lazy"
          alt="Vaso térmico y cesta con mantas junto a una repisa"
        />
        <div className="under">
          <h2>Tu hogar, a tu manera.</h2>
          <div>
            <p>Vaso térmico, lámpara LED y cesta organizadora por {priceOf(home)}.</p>
            {button(home)}
          </div>
        </div>
      </section>
      <section className="w sec esc">
        <div>
          <h2>Un escritorio más ordenado.</h2>
          <p className="setp">Los tres productos por {priceOf(desk)}.</p>
          <ul>
            {desk.map((p) => (
              <li key={p.id}>
                <img src={imageOf(p)} alt="" loading="lazy" />
                <span>{p.name}</span>
                <b>{money(p.price)}</b>
              </li>
            ))}
          </ul>
          {button(desk)}
        </div>
        <img
          className="ph"
          src="/images/set-escritorio.webp"
          loading="lazy"
          alt="Escritorio con teclado, mouse, lámpara y soporte para notebook"
        />
      </section>
    </>
  )
}
export function RegionOptions() {
  return (
    <>
      <option value="">Elige una región</option>
      {regions.map((r) => (
        <option key={r}>{r}</option>
      ))}
    </>
  )
}
export function Shipping({ region, choose }: { region: string; choose: (region: string) => void }) {
  const shipping = useTerms()?.shipping
  if (!shipping)
    return (
      <section id="envio" className="w sec env">
        <h2>Envíos a todo Chile.</h2>
        <p>Publicaremos el costo y el plazo antes de abrir las ventas.</p>
      </section>
    )
  const varies = Object.values(shipping.regions).some((price) => price !== shipping.price)
  // Sin subtotal: el costo antes de aplicar el envío gratis.
  const cost = shippingFor(-1, region, { shipping })!
  return (
    <section id="envio" className="w sec env">
      <h2>
        {varies && !region
          ? "Elige tu región para ver el envío."
          : `El envío cuesta ${money(cost)} a ${region || "todo Chile"}.`}
      </h2>
      <p>
        {shipping.freeFrom !== null && `Es gratis en compras desde ${money(shipping.freeFrom)}. `}
        Llega en un plazo de {deliveryTime(shipping)}.
      </p>
      <label className="fld">
        <span>¿A qué región enviamos?</span>
        <select value={region} onChange={(e) => choose(e.target.value)}>
          <RegionOptions />
        </select>
      </label>
      <p className="note" role="status">
        {region ? "Región elegida: " + region + "." : "Vale para todas las comunas de la región."}
      </p>
    </section>
  )
}
export function Faq() {
  return (
    <section id="preguntas" className="w sec faq">
      <h2>Antes de comprar</h2>
      <div>
        <details open>
          <summary>¿Puedo cambiar un producto?</summary>
          <p>
            Tienes {RETURN_DAYS} días desde que lo recibes para devolverlo.{" "}
            <a href={POLICIES + "#devoluciones"}>Ver cómo se hace</a>
          </p>
        </details>
        <details>
          <summary>¿Los precios son reales?</summary>
          <p>No todavía. Es un catálogo de demostración, con imágenes y precios ilustrativos.</p>
        </details>
        <details>
          <summary>¿Ya hacen envíos?</summary>
          <p>Todavía no se realizan despachos.</p>
        </details>
      </div>
    </section>
  )
}
