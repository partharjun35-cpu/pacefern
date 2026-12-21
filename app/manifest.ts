import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "PACEFERN",
    short_name: "PACEFERN",
    description:
      "Plan your timetable, prepare for exams, track progress and study smarter with an AI study assistant built for students.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#08090d",
    theme_color: "#08090d",
    categories: ["education", "productivity"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
