import { SiteAnalytics } from "@/components/site-analytics";
import type { Metadata, Viewport } from "next";
import { PwaRuntime } from "@/components/pwa/pwa-runtime";
import { Inter_Tight, Space_Grotesk, Syne } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import "./market.css";
import "./graphite.css";
import "./atlas.css";
import "./coastal.css";
import "./openers.css";
import "./racing.css";
import "./folio.css";

// Body font. Inter Tight keeps the same --font-inter variable name,
// so nothing else in the app needs to change.
const inter = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

// Display font for headings. Put the file at app/fonts/Fastelar.ttf.
// It only ships a regular weight, so it is declared as 400.
const fastelar = localFont({
  src: "./fonts/Fastelar.ttf",
  variable: "--font-fastelar",
  weight: "400",
  style: "normal",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const luxuryFont = Syne({
  subsets: ["latin"],
  variable: "--font-luxury",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://tryleadgen.app"),
  title: "LeadGen",
  applicationName: "LeadGen",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "LeadGen", statusBarStyle: "default" },
  icons: { apple: [{ url: "/pwa/apple-touch-icon.png", sizes: "180x180", type: "image/png" }] },
};

export const viewport: Viewport = { themeColor: "#070E1C" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`dark h-full antialiased ${inter.variable} ${fastelar.variable} ${spaceGrotesk.variable} ${luxuryFont.variable}`}
    >
      <body className="min-h-full flex flex-col font-sans bg-background text-foreground">
        {children}
        <PwaRuntime />
        <SiteAnalytics />
      </body>
    </html>
  );
}
