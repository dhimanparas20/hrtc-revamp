import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pahadi Bus: HRTC bus search", short_name: "Pahadi Bus", description: "Search HRTC buses, compare timings and pick your seat.",
    start_url: "/", display: "standalone", background_color: "#e3eae7", theme_color: "#0d6650", lang: "en-IN",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }, { src: "/apple-icon", sizes: "180x180", type: "image/png" }],
  };
}
