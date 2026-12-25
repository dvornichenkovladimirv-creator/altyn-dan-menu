import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Здоровье",
    short_name: "Здоровье",
    description: "Питание, вес, тренировки, замеры и анализы",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f7f4",
    theme_color: "#1f7a4d",
    lang: "ru",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
