"use client"
import { useCallback, useEffect, useState, type MouseEvent } from "react"
import { CHILE_PAGE } from "@/lib/chile"
import { ALL, FAVORITES, addLines, byId, categories, products, sorts, type Sort } from "@/lib/store"
import { Categories, Detail, Faq, Header, Hero, Products, Shipping, Waiting } from "./catalog"
import { Purchase, useShop } from "./shop"
import { Footer } from "./terms"
import { AdsConsent } from "./ads"
import { trackProduct } from "@/lib/pixel"
import { useCatalog } from "./use-catalog"
import { ShoreHero, ShoeStory } from "./shore"
import { usePack } from "./pack-buy"
import { PACK_ID } from "@/lib/pack"
const DEFAULT_SORT = sorts[0]
/** Guarda lo elegido en la dirección, para volver atrás, recargar o compartir el enlace. Conserva el resto, como los datos de un anuncio. */
function remember(changes: Record<string, string>, section = "", replace = false) {
  const url = new URL(location.href)
  for (const [key, value] of Object.entries(changes))
    if (value) url.searchParams.set(key, value)
    else url.searchParams.delete(key)
  url.hash = section
  if (replace) history.replaceState(null, "", url)
  else history.pushState(null, "", url)
}
function goTo(section: string) {
  const target = document.getElementById(section)
  target?.scrollIntoView?.()
  target?.focus({ preventScroll: true })
}
export function Store() {
  const catalog = useCatalog()
  const { state, load } = catalog
  const loaded = state === "ready"
  const shop = useShop(loaded)
  const { add, bag, change, customer, likes, openBag, save, update } = shop
  const pack = usePack(shop, catalog)
  // Mientras cargan se supone lo de hoy: las zapatillas son el único producto.
  const alone = state === "loading" || (loaded && products.length === 1 && !!pack.pack)
  const featured = alone || !!pack.pack
  const [tab, setTab] = useState(ALL)
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState<Sort>(DEFAULT_SORT)
  const [selected, select] = useState("")
  // Los que tienen página propia no se muestran en la ficha.
  const shown = byId(selected) ?? products.find((p) => !p.page)
  const restore = useCallback(() => {
    const given = new URLSearchParams(location.search)
    const category = given.get("categoria") ?? ""
    setTab([FAVORITES, ...categories].includes(category) ? category : ALL)
    setSort(sorts.find((s) => s === given.get("orden")) ?? DEFAULT_SORT)
    const product = byId(given.get("producto") ?? "")
    const id = product && !product.page ? product.id : ""
    select(id)
    return id
  }, [])
  useEffect(() => {
    if (!loaded) return
    const id = restore()
    if (id) trackProduct(id)
    else if (products.length === 1 && byId(PACK_ID)) trackProduct(PACK_ID)
    // Los productos llegan después de abrir la página y mueven lo que hay debajo: se vuelve a la sección pedida.
    const section = id ? "producto" : location.hash.slice(1)
    if (section) goTo(section)
    window.addEventListener("popstate", restore)
    return () => window.removeEventListener("popstate", restore)
  }, [loaded, restore])
  /** Con Ctrl, Cmd o Mayús el navegador abre el enlace en otra pestaña o ventana. */
  const follow = (e: MouseEvent, changes: Record<string, string>, section: string) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return false
    e.preventDefault()
    remember(changes, section)
    goTo(section)
    return true
  }
  const view = (e: MouseEvent, id: string) => {
    if (!follow(e, { producto: id }, "producto")) return
    trackProduct(id)
    select(id)
  }
  const pick = (category: string) => {
    remember({ categoria: category === ALL ? "" : category })
    setTab(category)
  }
  return (
    <div className={featured ? "pg sea" : "pg"}>
      <a className="skip" href={alone ? "#comprar" : "#productos"}>
        {alone ? "Saltar a la compra" : "Saltar al catálogo"}
      </a>
      {featured ? <ShoreHero alone={alone} pack={pack} /> : <Header />}
      <main>
        {alone ? (
          <ShoeStory pack={pack} shop={shop} />
        ) : (
          <>
            {!featured && <Hero view={view} />}
            {loaded ? (
              <>
                <Categories
                  pick={(e, c) => {
                    if (!follow(e, { categoria: c }, "productos")) return
                    setTab(c)
                    setQuery("")
                  }}
                />
                <Products
                  tab={tab}
                  pick={pick}
                  sort={sort}
                  order={(next) => {
                    remember({ orden: next === DEFAULT_SORT ? "" : next }, "", true)
                    setSort(next)
                  }}
                  query={query}
                  search={setQuery}
                  likes={likes}
                  save={save}
                  bag={bag}
                  add={add}
                  update={update}
                  view={view}
                />
                {shown && (
                  <Detail
                    product={shown}
                    bag={bag}
                    region={customer.region}
                    add={add}
                    buyNow={(line) => {
                      shop.put([line])
                      shop.proceed(addLines(bag, [line]))
                    }}
                    openBag={openBag}
                  />
                )}
              </>
            ) : (
              <Waiting retry={load} />
            )}
            <Shipping
              region={customer.region}
              choose={(region) => {
                change("region", region)
                change("comuna", "")
              }}
            />
            <Faq />
          </>
        )}
      </main>
      <Footer>
        <a href="#envio">Envío</a>
        <a href={CHILE_PAGE}>Envíos a todo Chile</a>
      </Footer>
      <Purchase shop={shop} />
      <AdsConsent />
    </div>
  )
}
