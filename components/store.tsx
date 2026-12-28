"use client"
import { useState } from "react"
import { addLines, byId, products } from "@/lib/store"
import { Categories, Detail, Faq, Header, Hero, Products, Sets, Shipping, type Tab } from "./catalog"
import { Purchase, useShop } from "./shop"
import { Footer } from "./terms"
import { AdsConsent } from "./ads"
import { trackProduct } from "@/lib/pixel"
export function Store() {
  const shop = useShop()
  const { add, bag, change, customer, likes, openBag, save, update } = shop
  const [tab, setTab] = useState<Tab>("Todo")
  const [query, setQuery] = useState("")
  const [selected, select] = useState(products[0].id)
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
        <Hero />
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
        <Detail
          product={byId(selected)!}
          view={view}
          bag={bag}
          region={customer.region}
          add={add}
          buyNow={(line) => {
            shop.put([line])
            shop.proceed(addLines(bag, [line]))
          }}
          openBag={openBag}
        />
        <Sets bag={bag} add={add} />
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
