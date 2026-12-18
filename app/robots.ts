import { publicMode, origin, privateRoutes } from "@/lib/seo";
import type { MetadataRoute } from "next";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return publicMode()
    ? {
        rules: {
          userAgent: "*",
          allow: "/",
          disallow: privateRoutes.map((r) => "/" + r),
        },
        sitemap: origin() + "/sitemap.xml",
      }
    : { rules: { userAgent: "*", disallow: "/" } };
}
