import type { MetadataRoute } from "next";
import { ROUTES } from "@/lib/routes";
import { absolute } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...["/", "/buses", "/ticket", "/cancel", "/payment-help", "/alerts", "/feedback", "/privacy"].map((path) => ({ url: absolute(path) })),
    ...ROUTES.map((r) => ({ url: absolute(`/buses/${r.slug}`), changeFrequency: "daily" as const })),
  ];
}
