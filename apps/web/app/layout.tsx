import type { Metadata, Viewport } from "next";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import { AgeGate } from "@/components/AgeGate";
import { ThemeProvider } from "@/components/ThemeProvider";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://humanorai-game.pages.dev";
const TITLE = "Human or AI? Can you tell who's real?";
const DESCRIPTION =
  "Chat with a stranger for 60 seconds. Then guess whether they're human or AI. Free to play, no account needed.";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: { default: TITLE, template: "%s · Human or AI" },
  description: DESCRIPTION,
  applicationName: "Human or AI",
  authors: [{ name: "Human or AI" }],
  openGraph: {
    type: "website",
    url: APP_URL,
    siteName: "Human or AI",
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Human or AI? Can you tell who's real?" }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og.png"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F2EA" },
    { media: "(prefers-color-scheme: dark)", color: "#171714" },
  ],
};

const themeScript = `(function(){try{var t=localStorage.getItem("hoa-theme");if(t==="dark"){document.documentElement.dataset.theme="dark";}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <ThemeProvider>
          <AgeGate>
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[110] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:text-paper"
            >
              Skip to content
            </a>
            <div className="flex min-h-dvh flex-col">
              <SiteHeader />
              <main id="main" className="flex-1">
                {children}
              </main>
              <SiteFooter />
            </div>
          </AgeGate>
        </ThemeProvider>
      </body>
    </html>
  );
}
