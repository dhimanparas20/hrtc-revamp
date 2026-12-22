import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Pahadi Bus: HRTC bus search", short_name: "Pahadi Bus", description: "Search HRTC buses, compare timings and pick your seat.",
    start_url: "/", display: "standalone", background_color: "#e3eae7", theme_color: "#0d6650", lang: "en-IN",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }, { src: "/icons/192", sizes: "192x192", type: "image/png" }, { src: "/icons/512", sizes: "512x512", type: "image/png" }],
  };
}
