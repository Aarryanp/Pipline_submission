import type { MetadataRoute } from "next";

// Lets students install Pipline on their phone's home screen. It then
// opens full screen, without the browser bar, like a normal app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pipline",
    short_name: "Pipline",
    description: "Internships, hackathons and freelance clients for students.",
    id: "/home",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    // Long-press the app icon for these shortcuts (Android).
    shortcuts: [
      { name: "Opportunities", url: "/opportunities", icons: [{ src: "/icon-192.png?v=pip3", sizes: "192x192" }] },
      { name: "Clients", url: "/pipeline", icons: [{ src: "/icon-192.png?v=pip3", sizes: "192x192" }] },
      { name: "Find businesses", url: "/search", icons: [{ src: "/icon-192.png?v=pip3", sizes: "192x192" }] },
    ],
    // Sharp Pip pictures from 192 up to 1024 (made by scripts/make-icons.mjs).
    // Android builds the launch screen from these, so it needs a big one or
    // it stretches a small one and Pip looks blurry.
    icons: [
      ...[192, 512, 768, 1024].map((n) => ({ src: `/icon-${n}.png?v=pip3`, sizes: `${n}x${n}`, type: "image/png", purpose: "any" as const })),
      ...[192, 512, 768, 1024].map((n) => ({ src: `/icon-maskable-${n}.png?v=pip3`, sizes: `${n}x${n}`, type: "image/png", purpose: "maskable" as const })),
    ],
  };
}
