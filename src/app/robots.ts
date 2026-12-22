import type { MetadataRoute } from "next";
import { absolute } from "@/lib/seo";

// Search results stay crawlable so their "noindex" can be seen.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] }, sitemap: absolute("/sitemap.xml") };
}
