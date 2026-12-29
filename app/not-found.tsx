import { Logo } from "@/components/brand"
export const metadata = { title: "Página no encontrada | Premium Store Max" }
export default function NotFound() {
  return (
    <div className="pg">
      <header className="w head">
        <Logo />
      </header>
      <main className="w lost">
        <h1>No encontramos esta página</h1>
        <p>El enlace puede estar incompleto o la página ya no existe.</p>
        <a className="go press" href="/#productos">
          Ver productos
        </a>
      </main>
    </div>
  )
}
