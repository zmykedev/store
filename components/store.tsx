"use client"
import { useState } from "react"
import { ALL, addLines, byId, products } from "@/lib/store"
import { Categories, Detail, Faq, Header, Hero, Products, Shipping, Waiting } from "./catalog"
import { Purchase, useShop } from "./shop"
import { Footer } from "./terms"
import { AdsConsent } from "./ads"
import { trackProduct } from "@/lib/pixel"
import { useCatalog } from "./use-catalog"
export function Store() {
  const { state, load } = useCatalog()
  const loaded = state === "ready"
  const shop = useShop(loaded)
  const { add, bag, change, customer, likes, openBag, save, update } = shop
  const [tab, setTab] = useState(ALL)
  const [query, setQuery] = useState("")
  const [selected, select] = useState("")
  // Los que tienen página propia no se muestran en la ficha.
  const shown = byId(selected) ?? products.find((p) => !p.page)
  const view = (id: string) => {
    trackProduct(id)
    select(id)
  }
  return (
    <div className="pg">
      <a className="skip" href="#productos">
        Saltar al catálogo
      </a>
      <Header />
      <main>
        <Hero loading={state === "loading"} view={view} />
        {loaded ? (
          <>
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
          <Waiting failed={state === "error"} retry={load} />
        )}
        <Shipping
          region={customer.region}
          choose={(region) => {
            change("region", region)
            change("comuna", "")
          }}
        />
        <Faq />
      </main>
      <Footer>
        <a href="#envio">Envío</a>
        <a href="/avance/">Plan del MVP</a>
      </Footer>
      <Purchase shop={shop} />
      <AdsConsent />
    </div>
  )
}
