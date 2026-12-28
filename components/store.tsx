"use client"
import { useState } from "react"
import { ALL, byId, products } from "@/lib/store"
import { Categories, Detail, Faq, Footer, Header, Hero, Products, Shipping, Waiting } from "./catalog"
import { Register } from "./commerce"
import { Purchase, useShop } from "./shop"
import { useCatalog } from "./use-catalog"
export function Store() {
  const { state, load } = useCatalog()
  const loaded = state === "ready"
  const shop = useShop(loaded)
  const { account, add, bag, form, formProps, likes, openAccount, openBag, save, update, user } = shop
  const [tab, setTab] = useState(ALL)
  const [query, setQuery] = useState("")
  const [selected, select] = useState("")
  // Los que tienen página propia no se muestran en la ficha.
  const shown = byId(selected) ?? products.find((p) => !p.page)
  return (
    <div className="pg">
      <a className="skip" href="#productos">
        Saltar al catálogo
      </a>
      <Header account={account} openAccount={openAccount} />
      <main>
        <Hero account={account} openAccount={openAccount} loading={state === "loading"} view={select} />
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
              view={select}
            />
            {shown && (
              <Detail
                product={shown}
                bag={bag}
                region={form.region}
                add={add}
                buyNow={(line) => {
                  shop.put([line])
                  shop.proceed()
                }}
                openBag={openBag}
              />
            )}
          </>
        ) : (
          <Waiting failed={state === "error"} retry={load} />
        )}
        <Shipping region={form.region} choose={(r) => formProps.change("region", r)} />
        <Register user={user} {...formProps} />
        <Faq />
      </main>
      <Footer />
      <Purchase shop={shop} />
    </div>
  )
}
