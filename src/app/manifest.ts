import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kya Hua? — cricket explained for the friend on the couch",
    short_name: "Kya Hua?",
    description: "Live stakes, the story of the match and a one-tap catch-up, in your language.",
    start_url: "/",
    display: "standalone",
    background_color: "#140708",
    theme_color: "#140708",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
