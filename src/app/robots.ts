import type { MetadataRoute } from "next";
import { origin, published } from "@/site-metadata";

export default function robots(): MetadataRoute.Robots {
  if (!published) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/restricted", "/app", "/card/", "/join/", "/invite", "/sign-"] },
    sitemap: origin + "/sitemap.xml",
  };
}
