export const dynamic = "force-static";
import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Chessi",
    short_name: "Chessi",
    start_url: "/",
    display: "standalone",
    background_color: "#191b20",
    theme_color: "#191b20",
    icons: [192, 512].map((w) => ({
      src: "/chessi-" + w + ".png",
      sizes: w + "x" + w,
      type: "image/png",
    })),
  };
}
