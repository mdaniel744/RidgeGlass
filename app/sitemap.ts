import { publicMode, origin, paths } from "@/lib/seo";
import { db } from "@/lib/db";
import type { MetadataRoute } from "next";
export const dynamic = "force-dynamic";
export default function sitemap(): MetadataRoute.Sitemap {
  return publicMode()
    ? paths(db().catalog()).map((path) => ({ url: origin() + "/" + path }))
    : [];
}
