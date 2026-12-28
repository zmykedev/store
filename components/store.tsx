"use client"
import { useState } from "react"
import { byId, products } from "@/lib/store"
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
import { Purchase, useShop } from "./shop"
export function Store() {
  const shop = useShop()
  const { add, bag, change, customer, likes, openBag, save, update } = shop
  const [tab, setTab] = useState<Tab>("Todo")
  const [query, setQuery] = useState("")
  const [selected, select] = useState(products[0].id)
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
          view={select}
        />
        <Detail
          product={byId(selected)!}
          view={select}
          bag={bag}
          region={customer.region}
          add={add}
          buyNow={(line) => {
            shop.put([line])
            shop.proceed()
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
      <Footer />
      <Purchase shop={shop} />
    </div>
  )
}
