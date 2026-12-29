import type { MetadataRoute } from "next";
import {
  PUBLIC_SITEMAP_ROUTES,
  buildAbsoluteUrl,
  getSiteUrl,
} from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const lastModified = new Date();

  return PUBLIC_SITEMAP_ROUTES.map((route) => ({
    url: buildAbsoluteUrl(route.path, siteUrl),
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
