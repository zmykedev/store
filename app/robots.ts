import type { MetadataRoute } from "next"
import { SITE } from "@/lib/site"
export const dynamic = "force-static"
/** Google puede leer la tienda; la administración y la API quedan fuera. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin/", "/api/", "/avance/"] },
    sitemap: SITE + "/sitemap.xml",
  }
}
