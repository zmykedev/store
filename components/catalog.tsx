import { useRef, useState } from "react"
import { Popover } from "@base-ui/react/popover"
import {
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  Menu,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
} from "lucide-react"
import { Logo, Mark, Spark } from "./brand"
import {
  products,
  byId,
  money,
  imageOf,
  looks,
  categories,
  defaults,
  selectProducts,
  sizes,
  sorts,
  type Category,
  type Filters,
  type Product,
} from "@/lib/store"
import { Button } from "./ui/button"

export type Panel =
  | "bag"
  | "search"
  | "likes"
  | "menu"
  | "filters"
  | "lookbook"
  | "brand"
  | "shipping"
  | "returns"
  | "checkout"
  | "payment"
export type OpenProduct = (product: Product, model?: boolean) => void
export type SaveProps = { likes: string[]; save: (id: string) => void }
type Browse = (category: Category) => void
type Open = (panel: Panel) => void
export function Header({
  quantity,
  likeCount,
  browse,
  open,
}: {
  quantity: number
  likeCount: number
  browse: Browse
  open: Open
}) {
  const [expanded, expand] = useState(false)
  return (
    <header className="top">
      <a className="skip" href="#coleccion">
        Saltar al catálogo
      </a>
      <button className="mobile-only icon" onClick={() => open("menu")} aria-label="Abrir menú">
        <Menu />
      </button>
      <Logo />
      <nav aria-label="Principal">
        <a href="#inicio" aria-current="page">
          Inicio
        </a>
        <Popover.Root open={expanded} onOpenChange={expand}>
          <Popover.Trigger className="shop-trigger">
            Tienda <ChevronDown size={16} />
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner sideOffset={18} className="popover">
              <Popover.Popup className="category-menu">
                {categories.map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      expand(false)
                      browse(c)
                    }}
                  >
                    {c === "Todo" ? "Ver todo" : c}
                  </button>
                ))}
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
        <button onClick={() => open("lookbook")}>Inspiración</button>
        <button onClick={() => open("brand")}>Nosotros</button>
      </nav>
      <div className="tools">
        <button className="icon" aria-label="Buscar productos" onClick={() => open("search")}>
          <Search />
        </button>
        <button
          className="icon heart-head"
          aria-label={"Favoritos (" + likeCount + ")"}
          onClick={() => open("likes")}
        >
          <Heart />
          {likeCount > 0 && <span />}
        </button>
        <button
          className="icon bag-head"
          aria-label={"Carrito (" + quantity + ")"}
          onClick={() => open("bag")}
        >
          <ShoppingBag />
          <span>{quantity}</span>
        </button>
      </div>
    </header>
  )
}
export function MenuContent({
  open,
  browse,
  likeCount,
}: {
  open: Open
  browse: Browse
  likeCount: number
}) {
  return (
    <div className="menu-content">
      {categories.map((c) => (
        <button key={c} onClick={() => browse(c)}>
          {c === "Todo" ? "Toda la tienda" : c}
        </button>
      ))}
      <button onClick={() => open("likes")}>Favoritos ({likeCount})</button>
      <button onClick={() => open("lookbook")}>Inspiración</button>
      <button onClick={() => open("brand")}>Nosotros</button>
    </div>
  )
}
export function Hero({ browse, view, demo }: { browse: Browse; view: OpenProduct; demo: boolean }) {
  const [index, change] = useState(0)
  const start = useRef(0)
  const look = looks[index]
  const slide = (step: number) => change((i) => (i + step + looks.length) % looks.length)
  return (
    <section
      className={"hero scene-" + look.id}
      aria-label="Campañas"
      aria-roledescription="carrusel"
      onTouchStart={(e) => {
        start.current = e.touches[0].clientX
      }}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - start.current
        if (Math.abs(dx) > 65) slide(dx < 0 ? 1 : -1)
      }}
    >
      <img
        className="campaign"
        key={look.id}
        src={"/images/look-" + look.id + ".webp"}
        alt={look.alt}
        fetchPriority="high"
      />
      <div className="hero-copy">
        <div className="eyebrow">
          <Mark /> PREMIUM STORE MAX
        </div>
        <h1 aria-live="polite" key={index}>
          {look.lines[0]}
          <br />
          <span>
            {look.lines[1]}

          </span>
        </h1>
        <p className="hero-subtitle">Tecnología, hogar y esenciales para cada día.</p>
        <Button className="cta" onClick={() => browse("Todo")}>
          {demo ? "Explorar catálogo" : "Explorar catálogo de muestra"}
        </Button>
      </div>
      <div className="carousel-controls">
        <button className="circle" onClick={() => slide(-1)} aria-label="Campaña anterior">
          <ChevronLeft />
        </button>
        <button className="circle" onClick={() => slide(1)} aria-label="Campaña siguiente">
          <ChevronRight />
        </button>
        <div className="counter">
          <span>0{index + 1}</span>
          <div>
            <i style={{ width: ((index + 1) * 100) / looks.length + "%" }} />
          </div>
          0{looks.length}
        </div>
      </div>
      <button className="model-link" onClick={() => view(byId(look.id)!, true)}>
        <Box size={20} strokeWidth={1.6} />
        {demo ? "Ver en 3D" : "Ver muestra 3D"}
      </button>
    </section>
  )
}
export function Like({ product, likes, save }: { product: Product } & SaveProps) {
  const active = likes.includes(product.id)
  return (
    <button
      type="button"
      onClick={() => save(product.id)}
      aria-label={"Favorito · " + product.name}
      aria-pressed={active}
      className="icon like"
    >
      <Heart fill={active ? "currentColor" : "none"} />
    </button>
  )
}
type Cards = { items: Product[]; view: OpenProduct } & SaveProps
export function Results({ items, view, ...like }: Cards) {
  return (
    <div className="results">
      {items.map((p) => (
        <div className="product-row" key={p.id}>
          <button onClick={() => view(p)}>
            <span className="thumb">
              <img src={imageOf(p)} alt="" />
            </span>
            <span>
              <strong>{p.name}</strong>
              <small>{p.category} · {p.color}</small>
              {money(p.price)}
            </span>
          </button>
          <Like product={p} {...like} />
        </div>
      ))}
    </div>
  )
}
export function SearchContent(props: Omit<Cards, "items">) {
  const [query, setQuery] = useState("")
  const matches = selectProducts("Todo", defaults, query)
  return (
    <>
      <label className="query">
        <Search />
        <input
          type="search"
          aria-label="Buscar por nombre o color"
          placeholder="Buscar por nombre o color"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <p role="status" className="sub">
        {matches.length
          ? query
            ? matches.length + " resultados"
            : "Todo el catálogo"
          : "Sin resultados. Prueba con otro nombre o categoría."}
      </p>
      <Results items={matches} {...props} />
    </>
  )
}
type FilterProps = { filters: Filters; apply: (f: Filters) => void }
export function FilterContent({ filters, apply, category }: FilterProps & { category: Category }) {
  const [draft, set] = useState(filters)
  const n = selectProducts(category, draft).length
  return (
    <div className="vstack">
      <fieldset>
        <legend>Variante</legend>
        <div className="sizes">
          {sizes.map((size) => (
            <button
              key={size}
              aria-pressed={draft.size === size}
              onClick={() => set({ ...draft, size: draft.size === size ? "" : size })}
            >
              {size}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="range">
        Precio máximo <b>{money(draft.max)}</b>
        <input
          type="range"
          min={5000}
          max={75000}
          step={1000}
          value={draft.max}
          onChange={(e) => set({ ...draft, max: +e.target.value })}
        />
      </label>
      <fieldset>
        <legend>Ordenar por</legend>
        {sorts.map((sort) => (
          <label key={sort} className="option">
            <input
              type="radio"
              name="orden"
              checked={draft.sort === sort}
              onChange={() => set({ ...draft, sort })}
            />
            {sort}
          </label>
        ))}
      </fieldset>
      <Button className="action" onClick={() => apply(draft)}>
        Ver resultados ({n})
      </Button>
      <button className="text-link" onClick={() => set(defaults)}>
        Restablecer filtros
      </button>
    </div>
  )
}
export function Collection({
  category,
  choose,
  filters,
  open,
  view,
  clear,
  ...like
}: Omit<Cards, "items"> & {
  category: Category
  choose: Browse
  filters: Filters
  open: Open
  clear: () => void
}) {
  const items = selectProducts(category, filters)
  const applied =
    Number(!!filters.size) +
    Number(filters.max !== defaults.max) +
    Number(filters.sort !== defaults.sort)
  return (
    <section id="coleccion" className="collection" aria-label="Catálogo">
      <div className="collection-top">
        <h2>
          Descubre el catálogo
          <Spark />
        </h2>
        <div className="categories">
          {categories.map((c) => (
            <button key={c} aria-pressed={c === category} onClick={() => choose(c)}>
              {c}
            </button>
          ))}
        </div>
        <button className="filter" onClick={() => open("filters")}>
          <SlidersHorizontal size={17} />
          Filtros{applied > 0 ? " (" + applied + ")" : ""}
        </button>
      </div>
      {!items.length && (
        <div className="empty">
          <p>No hay productos con estos filtros.</p>
          <Button className="action" onClick={clear}>
            Ver todo
          </Button>
        </div>
      )}
      <div className="products">
        {items.map((p) => (
          <article className="card" key={p.id}>
            <button className="product" onClick={() => view(p)} aria-label={"Ver " + p.name}>
              <div className="product-image">
                <img
                  width="627"
                  height="627"
                  loading={products.indexOf(p) < 4 ? "eager" : "lazy"}
                  src={imageOf(p)}
                  alt={p.name + " en " + p.color}
                />
                <span className="add">
                  <Plus size={19} />
                </span>
              </div>
              <div className="info">
                <div>
                  <h3>{p.name}</h3>
                  <small>{p.category} · {p.color}</small>
                </div>
                <strong>{money(p.price)}</strong>
              </div>
            </button>
            <Like product={p} {...like} />
            {p.shape && (
              <button
                className="mini-model"
                aria-label={"Ver " + p.name + " en 3D"}
                onClick={() => view(p, true)}
              >
                <Box size={16} />
                3D
              </button>
            )}
          </article>
        ))}
      </div>
    </section>
  )
}
export function Lookbook({ view }: { view: OpenProduct }) {
  return (
    <div className="looks">
      {looks.map((look) => (
        <button key={look.id} onClick={() => view(byId(look.id)!)}>
          <img src={"/images/look-" + look.id + ".webp"} alt={look.alt} />
          <span>{look.title}</span>
          <small>
            {byId(look.id)!.name} <Plus size={16} />
          </small>
        </button>
      ))}
    </div>
  )
}
export function Footer({ open }: { open: Open }) {
  return (
    <footer>
      <div className="foot">
        <Logo />
        <span>
          Tu tienda multicategoría
          <br />
          Santiago, Chile
        </span>
        <nav aria-label="Información">
          <button onClick={() => open("brand")}>Nosotros</button>
          <button onClick={() => open("shipping")}>Envíos</button>
          <button onClick={() => open("returns")}>Cambios</button>
          <a href="/avance/">Avance del proyecto</a>
        </nav>
      </div>
      <div className="fine">
        <span>Premium Store Max © 2026</span>
        <span>Vista previa privada · CLP</span>
      </div>
    </footer>
  )
}
