import { PackageOpen } from "lucide-react"
export function Logo() {
  return (
    <a className="logo" href="/" aria-label="Premium Store Max, inicio">
      <span className="logo-symbol" aria-hidden="true"><PackageOpen size={27} strokeWidth={2.3}/></span>
      <span className="logo-wordmark"><strong>premium<span>max</span></strong><small>STORE</small></span>
    </a>
  )
}
export function Mark() {
  return <PackageOpen className="mark" aria-hidden="true" strokeWidth={2.25}/>
}
export function Spark() {
  return null
}
