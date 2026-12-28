"use client"
import { useState } from "react"
import { byId, products } from "@/lib/store"
import { Categories, Detail, Faq, Header, Hero, Products, Sets, Shipping, type Tab } from "./catalog"
import { Register } from "./commerce"
import { Purchase, useShop } from "./shop"
import { Footer } from "./terms"
export function Store() {
  const shop = useShop()
  const { account, add, bag, form, formProps, likes, openAccount, openBag, save, update, user } = shop
  const [tab, setTab] = useState<Tab>("Todo")
  const [query, setQuery] = useState("")
  const [selected, select] = useState(products[0].id)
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
            shop.put([line])
            shop.proceed()
          }}
          openBag={openBag}
        />
        <Sets bag={bag} add={add} />
        <Shipping region={form.region} choose={(r) => formProps.change("region", r)} />
        <Register user={user} {...formProps} />
        <Faq />
      </main>
      <Footer>
        <a href="#envio">Envío</a>
        <a href="/avance/">Plan del MVP</a>
      </Footer>
      <Purchase shop={shop} />
    </div>
  )
}
