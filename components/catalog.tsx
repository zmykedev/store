import { Suspense, lazy, useEffect, useRef, useState, type MouseEvent } from "react"
import { Box, Image as Photo } from "lucide-react"
import { Logo } from "./brand"
import { CartIcon, Stepper } from "./cart"
import { features } from "@/lib/features"
import {
  ALL,
  FAVORITES,
  MAX,
  byId,
  canAdd,
  categories,
  defaultLine,
  imageOf,
  limitOf,
  money,
  plural,
  priceOf,
  products,
  quantityOf,
  regions,
  selectProducts,
  soldOut,
  sorts,
  units,
  type Line,
  type Product,
  type Sort,
} from "@/lib/store"
import { POLICIES, RETURN_DAYS, deliveryTime, shippingFor } from "@/lib/terms"
import { ShippingFact, useTerms } from "./terms"
const Viewer = lazy(() => import("./three/viewer"))
const samePrice = (p: Product) => p.variants.every((v) => v.price === p.price)
/** Agrega al carro; `from` es el botón, para animar la foto desde ahí. */
export type Add = (lines: Line[], from: Element) => void
/** Abre la ficha. Un producto con página propia sigue su enlace. */
type View = (e: MouseEvent, id: string) => void
const linkOf = (p: Product) => p.page ?? "/?producto=" + encodeURIComponent(p.id) + "#producto"
type Update = (line: Line, quantity: number) => void

export function Header() {
  return (
    <header className="w head">
      <Logo href="#inicio" />
      <nav aria-label="Principal">
        <a href="#productos">Productos</a>
        <a href="#envio">Envío</a>
        <a href="#preguntas">Preguntas</a>
      </nav>
    </header>
  )
}
export function Hero({ loading, view }: { loading: boolean; view: View }) {
  const featured = products[0]
  return (
    <section id="inicio" className="w hero">
      <h1>Todo en un solo lugar.</h1>
      <p>
        Compra desde cualquier región de Chile.
        <br />
        Pides por WhatsApp y pagas por transferencia.
      </p>
      <div className="cta-row">
        <a className="go press" href="#productos">
          Ver productos
        </a>
      </div>
      {loading && <div className="heroimg" />}
      {!loading && featured && (
        <a
          className="heroimg"
          href={linkOf(featured)}
          onClick={(e) => !featured.page && view(e, featured.id)}
        >
          <img src={imageOf(featured)} fetchPriority="high" alt={featured.name} />
        </a>
      )}
    </section>
  )
}
export function Categories({ pick }: { pick: (e: MouseEvent, category: string) => void }) {
  if (categories.length < 2) return null
  return (
    <section className="w sec">
      <h2>¿Qué estás buscando?</h2>
      <div className="cats">
        {categories.map((c) => {
          const items = selectProducts(c)
          return (
            <a
              className="cat"
              href={"/?categoria=" + encodeURIComponent(c) + "#productos"}
              key={c}
              onClick={(e) => pick(e, c)}
            >
              <img src={imageOf(items[0])} alt="" loading="lazy" />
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
  const gone = soldOut(p)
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
            disabled: last.quantity >= limitOf(last),
            act: () => update(last, last.quantity + 1),
          }}
        />
      ) : (
        <button
          type="button"
          className="buy press"
          aria-label={(gone ? "Agotado: " : "Agregar al carro: ") + p.name}
          disabled={gone}
          onClick={(e) => {
            swapped.current = true
            add([defaultLine(p)], e.currentTarget)
          }}
        >
          {!gone && <CartIcon size={22} />}
          {gone ? "Agotado" : "Agregar al carro"}
        </button>
      )}
    </div>
  )
}
/** Mientras llegan los productos, o si no se pudieron leer. */
export function Waiting({ failed, retry }: { failed: boolean; retry: () => void }) {
  return (
    <section id="productos" className="w sec waiting">
      <h2>Productos</h2>
      {failed ? (
        <div className="none">
          <p role="alert">No pudimos cargar los productos.</p>
          <button type="button" className="go press" onClick={retry}>
            Reintentar
          </button>
        </div>
      ) : (
        <>
          <p className="sr-only" role="status">
            Cargando productos…
          </p>
          <div className="products" aria-hidden="true">
            {[1, 2, 3].map((n) => (
              <div className="hold" key={n} />
            ))}
          </div>
        </>
      )}
    </section>
  )
}
export function Products({
  tab,
  pick,
  sort,
  order,
  query,
  search,
  likes,
  save,
  bag,
  add,
  update,
  view,
}: {
  tab: string
  pick: (tab: string) => void
  sort: Sort
  order: (sort: Sort) => void
  query: string
  search: (query: string) => void
  likes: string[]
  save: (id: string) => void
  bag: Line[]
  add: Add
  update: Update
  view: View
}) {
  const items =
    tab === FAVORITES
      ? selectProducts(ALL, sort, query).filter((p) => likes.includes(p.id))
      : selectProducts(tab, sort, query)
  return (
    <section id="productos" className="w sec" tabIndex={-1}>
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
            onChange={(e) => order(e.target.value as Sort)}
          >
            {sorts.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="tabs" role="group" aria-label="Categorías">
        {[ALL, ...categories, FAVORITES].map((t) => (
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
                  href={linkOf(p)}
                  aria-label={"Ver " + p.name}
                  onClick={(e) => !p.page && view(e, p.id)}
                >
                  <img src={imageOf(p)} alt={p.name} loading="lazy" />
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
                <h3>
                  {/* La foto ya es el enlace para el teclado: aquí solo suma una zona donde tocar. */}
                  <a href={linkOf(p)} tabIndex={-1} onClick={(e) => !p.page && view(e, p.id)}>
                    {p.name}
                  </a>
                </h3>
                <span>{p.category}</span>
                <b>{(samePrice(p) ? "" : "Desde ") + money(p.price)}</b>
              </div>
              {p.page ? (
                <div className="act">
                  <a className="buy press" href={p.page} aria-label={"Elegir tallas: " + p.name}>
                    {soldOut(p) ? "Agotado" : "Elegir tallas"}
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
            {!products.length
              ? "Todavía no hay productos publicados. Vuelve pronto."
              : tab === FAVORITES && !query
                ? "Todavía no guardas favoritos. Toca el corazón de un producto."
                : "No encontramos ese producto. Prueba con otra palabra."}
          </p>
          {products.length > 0 && (
            <button
              type="button"
              className="go press"
              onClick={() => {
                pick(ALL)
                search("")
                order("Destacados")
              }}
            >
              Ver todos los productos
            </button>
          )}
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
  const [size, setSize] = useState(defaultLine(p).size)
  const [wanted, want] = useState(1)
  const limit = limitOf({ id: p.id, size, quantity: 1 })
  const room = Math.max(0, limit - quantityOf(bag, { id: p.id, size, quantity: 1 }))
  const full = room === 0
  const quantity = Math.max(1, Math.min(wanted, room))
  const line = { id: p.id, size, quantity }
  const had = units(bag.filter((l) => l.id === p.id))
  return (
    <div className="dt">
      <h2>{p.name}</h2>
      <strong className="big">{money(priceOf(line))}</strong>
      {p.description && <p className="desc">{p.description}</p>}
      <div className="opt">
        <span>
          Elegiste: <b>{size}</b>
        </span>
        <div className="vars" role="group" aria-label="Variante">
          {p.variants.map(({ name, stock }) => (
            <button
              type="button"
              className="var press"
              key={name}
              aria-pressed={name === size}
              disabled={stock === 0}
              onClick={() => setSize(name)}
            >
              {name}
              {stock === 0 && " (agotado)"}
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
            {quantity} por {money(priceOf(line) * quantity)}
          </b>
        )}
      </div>
      {full && (
        <p role="alert" className="err">
          {limit === 0
            ? "Este producto está agotado."
            : limit < MAX
              ? "Ya tienes en tu carro todas las unidades que quedan."
              : "Alcanzaste el límite para este carro."}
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
        {p.details && (
          <p className="desc">
            <b>Medidas y detalles</b>
            {p.details}
          </p>
        )}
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
  const [photo, choose] = useState(0)
  const src = p.photos[photo] ?? imageOf(p)
  return (
    <>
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
            <img className={near ? "foto cerca" : "foto"} src={src} alt={p.name} />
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
      {p.photos.length > 1 && (
        <div className="thumbs" role="group" aria-label="Fotos del producto">
          {p.photos.map((url, i) => (
            <button
              type="button"
              className="th"
              key={url}
              aria-pressed={i === photo}
              aria-label={"Foto " + (i + 1)}
              onClick={() => {
                choose(i)
                show(false)
              }}
            >
              <img src={url} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </>
  )
}
export function Detail({ product, ...buy }: Buy & { product: Product }) {
  return (
    <section id="producto" className="w sec det" tabIndex={-1} aria-label="Producto elegido">
      <div>
        <Shot key={product.id} product={product} />
      </div>
      <Sheet key={product.id} product={product} {...buy} />
    </section>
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
      {varies && (
        <>
          <label className="fld">
            <span>¿A qué región enviamos?</span>
            <select value={region} onChange={(e) => choose(e.target.value)}>
              <RegionOptions />
            </select>
          </label>
          <p className="note" role="status">
            {region ? "Región elegida: " + region + "." : "Vale para todas las comunas de la región."}
          </p>
        </>
      )}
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
          <summary>¿Cómo compro?</summary>
          <p>
            Agrega productos al carro, escribe tus datos de entrega y envía el pedido por WhatsApp. Pagas
            por transferencia cuando la tienda lo confirma. No necesitas una cuenta.
          </p>
        </details>
      </div>
    </section>
  )
}
