import type { MetadataRoute } from "next"
import { SITE, publicPages } from "@/lib/site"
export const dynamic = "force-static"
export default function sitemap(): MetadataRoute.Sitemap {
  return publicPages.map((path) => ({ url: SITE + path }))
}
