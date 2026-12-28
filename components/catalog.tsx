import { Suspense, lazy, useState } from "react"
import { Box, Image as Photo } from "lucide-react"
import { Logo } from "./brand"
import { features } from "@/lib/features"
import {
  FREE_FROM,
  SHIPPING,
  byId,
  canAdd,
  categories,
  defaultLine,
  imageOf,
  money,
  products,
  regions,
  selectProducts,
  sets,
  sorts,
  type Category,
  type Line,
  type Product,
  type Sort,
} from "@/lib/store"
const Viewer = lazy(() => import("./three/viewer"))
export type Tab = Category | "Favoritos"
const tabs: Tab[] = [...categories, "Favoritos"]
const altOf = (p: Product) => p.name + ", " + p.color.toLowerCase()
const plural = (n: number) => n + (n === 1 ? " producto" : " productos")

export function Header({
  quantity,
  account,
  openAccount,
  openBag,
}: {
  quantity: number
  account: string
  openAccount: () => void
  openBag: () => void
}) {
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
        <button
          type="button"
          className="press dark"
          aria-label={"Abrir carrito, " + plural(quantity)}
          onClick={openBag}
        >
          Carrito {quantity}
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
            return (
              <a className="cat" href="#productos" key={c} onClick={() => pick(c)}>
                <img src={imageOf(items[items.length - 1])} alt="" loading="lazy" />
                <b>{c}</b>
                <span>{plural(items.length)}</span>
              </a>
            )
          })}
      </div>
    </section>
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
  view,
}: {
  tab: Tab
  pick: (tab: Tab) => void
  query: string
  search: (query: string) => void
  likes: string[]
  save: (id: string) => void
  bag: Line[]
  add: (line: Line) => void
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
          const line = defaultLine(p)
          return (
            <article className="card" key={p.id}>
              <div className="tile">
                <a className="pic" href="#producto" aria-label={"Ver " + p.name} onClick={() => view(p.id)}>
                  <img src={imageOf(p)} alt={altOf(p)} loading="lazy" />
                </a>
                <button
                  type="button"
                  className="fav"
                  aria-pressed={liked}
                  aria-label={"Favorito: " + p.name}
                  onClick={() => save(p.id)}
                >
                  <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" strokeLinejoin="round">
                    <path d="M12 20.500S3.500 15.600 3.500 9.300A4.700 4.700 0 0 1 12 6.600a4.700 4.700 0 0 1 8.500 2.700c0 6.300-8.500 11.200-8.500 11.200z" />
                  </svg>
                </button>
              </div>
              <div className="info">
                <div>
                  <h3>{p.name}</h3>
                  <span>{p.color}</span>
                  <b>{money(p.price)}</b>
                </div>
                <button
                  type="button"
                  className="buy press"
                  aria-label={"Agregar al carrito: " + p.name}
                  disabled={!canAdd(bag, line)}
                  onClick={() => add(line)}
                >
                  {bag.some((l) => l.id === p.id) ? "Otro más" : "Agregar"}
                </button>
              </div>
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
/** Ficha del producto elegido. Se monta con key={product.id} para reiniciar variante, zoom y 3D. */
function Sheet({ product: p, bag, add }: { product: Product; bag: Line[]; add: (line: Line) => void }) {
  const [size, setSize] = useState(p.sizes[0])
  const line = { id: p.id, size, quantity: 1 }
  const full = !canAdd(bag, line)
  return (
    <div className="dt">
      <h2>{p.name}</h2>
      <p>{p.description}</p>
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
      <strong className="big">{money(p.price)}</strong>
      {full && (
        <p role="alert" className="err">
          Alcanzaste el límite para este carrito.
        </p>
      )}
      <button type="button" className="go press" disabled={full} onClick={() => add(line)}>
        Agregar al carrito
      </button>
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
  bag,
  add,
}: {
  product: Product
  view: (id: string) => void
  bag: Line[]
  add: (line: Line) => void
}) {
  return (
    <section id="producto" className="w sec det" aria-label="Producto elegido">
      <div>
        <Shot key={product.id} product={product} />
        <div className="thumbs" role="group" aria-label="Elegir producto">
          {products.map((p) => (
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
      <Sheet key={product.id} product={product} bag={bag} add={add} />
    </section>
  )
}
const priceOf = (items: Product[]) => money(items.reduce((sum, p) => sum + p.price, 0))
export function Sets({ addAll }: { addAll: (lines: Line[]) => void }) {
  const [home, desk] = [sets.hogar, sets.escritorio].map((ids) => ids.map((id) => byId(id)!))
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
            <p>Vaso térmico, lámpara LED y cesta organizadora.</p>
            <button type="button" className="go press" onClick={() => addAll(home.map(defaultLine))}>
              Agregar los 3 por {priceOf(home)}
            </button>
          </div>
        </div>
      </section>
      <section className="w sec esc">
        <div>
          <h2>Un escritorio más ordenado.</h2>
          <ul>
            {desk.map((p) => (
              <li key={p.id}>
                <img src={imageOf(p)} alt="" loading="lazy" />
                <span>{p.name}</span>
                <b>{money(p.price)}</b>
              </li>
            ))}
          </ul>
          <button type="button" className="go press" onClick={() => addAll(desk.map(defaultLine))}>
            Agregar los 3 por {priceOf(desk)}
          </button>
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
  return (
    <section id="envio" className="w sec env">
      <h2>El envío cuesta {money(SHIPPING)} a todo Chile.</h2>
      <p>Es gratis en compras desde {money(FREE_FROM)}.</p>
      <label className="fld">
        <span>¿A qué región enviamos?</span>
        <select value={region} onChange={(e) => choose(e.target.value)}>
          <RegionOptions />
        </select>
      </label>
      <p className="note" role="status">
        {region ? "Región elegida: " + region + "." : "Vale para Santiago y para todas las regiones."}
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
          <p>La política de cambios y devoluciones se publicará antes de abrir las ventas.</p>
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
export function Footer() {
  return (
    <footer className="w foot">
      <span>Premium Store Max © 2026, Santiago, Chile</span>
      <a href="#registro">Registrarse</a>
      <a href="#envio">Envío</a>
      <a href="/avance/">Plan del MVP</a>
    </footer>
  )
}
