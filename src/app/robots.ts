import type { MetadataRoute } from "next";
import {
  DISALLOWED_ROBOTS_PATHS,
  buildAbsoluteUrl,
  getSiteUrl,
} from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [...DISALLOWED_ROBOTS_PATHS],
      },
    ],
    sitemap: buildAbsoluteUrl("/sitemap.xml", siteUrl),
    host: siteUrl,
  };
}
