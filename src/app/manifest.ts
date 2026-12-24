import type { MetadataRoute } from "next";
import { SEO_DEFAULTS } from "@/lib/seo";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SEO_DEFAULTS.titleDefault,
    short_name: SEO_DEFAULTS.siteName,
    description: SEO_DEFAULTS.description,
    start_url: "/",
    display: "standalone",
    background_color: "#EFEFEF",
    theme_color: "#0000EE",
    lang: "pt-BR",
  };
}
