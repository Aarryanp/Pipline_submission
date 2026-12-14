import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import { PageMoves } from "@/components/page-moves";
import { BackgroundJobs } from "@/components/background-jobs";
import { ServiceWorker } from "@/components/service-worker";
import { TapFeel } from "@/components/tap-feel";
import { WarmUp } from "@/components/warm-up";

// Manrope (Proof sheet look): friendly but sharp, easy to read on phones.
// Next.js downloads it at build time and serves it from our own site.
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });

// iPhone screen sizes (CSS pixels and pixel ratio), same list as scripts/make-splash.mjs.
const SPLASH = [
  [375, 667, 2], [414, 896, 2], [375, 812, 3], [414, 896, 3], [390, 844, 3],
  [393, 852, 3], [428, 926, 3], [430, 932, 3], [402, 874, 3], [440, 956, 3],
] as const;

export const metadata: Metadata = {
  metadataBase: new URL("https://pitch-proof.vercel.app"),
  title: "Pipline",
  description: "Internships, hackathons and paid client work, matched to your skills. Pip reads your resume, ranks openings, checks hackathon rules and drafts emails to local businesses you approve.",
  // Shared links (WhatsApp, LinkedIn, X) show a card with Pip:
  // app/opengraph-image.jpg, picked up by Next.js on its own.
  openGraph: { siteName: "Pipline", title: "Pipline", description: "Internships, hackathons and paid client work, matched to your skills.", type: "website" },
  twitter: { card: "summary_large_image", title: "Pipline", description: "Internships, hackathons and paid client work, matched to your skills." },
  // On iPhone, "Add to Home Screen" opens the app full screen.
  // The launch screens (white with Pip, made by scripts/make-splash.mjs) show
  // while the installed app opens, then the in-app splash takes over.
  appleWebApp: {
    capable: true,
    title: "Pipline",
    statusBarStyle: "default",
    startupImage: SPLASH.map(([w, h, r]) => ({
      url: `/splash/${w * r}x${h * r}.png`,
      media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)`,
    })),
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#1d1e22" },
  ],
  viewportFit: "cover",
};

// Runs before the page paints: picks light or dark (the saved choice, else the
// computer's setting) so there is no flash, and shows the splash only once a visit.
// Right after signing in (the pp-arrive note from /auth/callback), the page
// opens behind a dark curtain that lifts instead (see "Sign in moves" in globals.css).
// Company pages (/p/...) are always light: they're a letter to a business owner.
const startScript = `try{var d=document.documentElement;var t=localStorage.getItem("pp-theme");if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}if(location.pathname.indexOf("/p/")===0){t="light"}d.dataset.theme=t}catch(e){}try{if(sessionStorage.getItem("pp-splash")){d.classList.add("pp-splash-seen")}else{sessionStorage.setItem("pp-splash","1");setTimeout(function(){d.classList.add("pp-splash-seen")},2150)}}catch(e){}try{if(/[?&]tour=(ask|pip)/.test(location.search)){d.setAttribute("data-tour-black","");d.classList.add("pp-splash-seen");var st=document.createElement("style");st.textContent="html[data-tour-black]{background:#0b0c0e}html[data-tour-black] body::after{content:'';position:fixed;inset:0;z-index:59;background:#0b0c0e}html[data-tour-black] header,html[data-tour-black] nav{visibility:hidden}html[data-tour-black]::view-transition{display:none}";document.head.appendChild(st);setTimeout(function(){d.removeAttribute("data-tour-black")},5000)}}catch(e){}try{if(document.cookie.indexOf("pp-arrive=1")>-1){document.cookie="pp-arrive=; Max-Age=0; path=/";if(!matchMedia("(prefers-reduced-motion: reduce)").matches){d.classList.add("pp-arrive","pp-splash-seen");setTimeout(function(){d.classList.remove("pp-arrive")},1500)}}}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${manrope.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: startScript }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        {children}
        <PageMoves />
        <ServiceWorker />
        <TapFeel />
        <WarmUp />
        <Suspense>
          <BackgroundJobs />
        </Suspense>
      </body>
    </html>
  );
}
