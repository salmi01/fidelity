import type { MetadataRoute } from "next";
import { origin, published } from "@/site-metadata";

export default function sitemap(): MetadataRoute.Sitemap {
  return published ? [{ url: origin + "/" }] : [];
}
