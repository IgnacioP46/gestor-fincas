import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return ["", "/servicios", "/administrador-fincas-chamberi", "/contacto"].map(
    (p) => ({
      url: `${SITE.url}${p}`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: p === "" ? 1 : 0.8,
    }),
  );
}
