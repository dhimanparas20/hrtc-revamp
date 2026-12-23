import type { Metadata, Viewport } from "next";
import { Anek_Devanagari, Bricolage_Grotesque, Manrope } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { ThemeColor } from "@/components/theme-toggle";
import { PausedNotice } from "@/components/alert-notices";
import { AlertsProvider } from "@/components/alerts-context";
import { LanguageSync, T } from "@/components/language";
import { LANGUAGE_SCRIPT } from "@/lib/i18n/script";
import { PageViews, PublicOnly } from "@/components/public-only";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import "./globals.css";

const heading = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-heading", display: "swap" });
const body = Manrope({ subsets: ["latin"], variable: "--font-body", display: "swap" });
/** Downloaded only when Hindi letters are on the page. */
const hindi = Anek_Devanagari({ subsets: ["devanagari"], variable: "--font-hindi", display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  // Numbers in tables are not phone numbers.
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "default" },
  formatDetection: { telephone: false },
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION, other: process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : {} },
  title: { default: "Pahadi Bus | HRTC bus search", template: "%s | Pahadi Bus" },
  description: "Search HRTC buses, compare timings and pick your seat. Payment and tickets are handled by HRTC.",
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#e3eae7",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${heading.variable} ${body.variable} ${hindi.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: LANGUAGE_SCRIPT }} /></head>
      <body className="flex min-h-dvh flex-col antialiased">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
          <ThemeColor />
          <a href="#main" className="btn btn-primary fixed top-2 left-2 z-50 -translate-y-20 focus:translate-y-0"><T>Skip to content</T></a>
          <LanguageSync />
          <PageViews />
          <AlertsProvider>
            <PublicOnly><SiteHeader /><PausedNotice /></PublicOnly>
            <main id="main" className="flex-1">{children}</main>
            <PublicOnly><SiteFooter /></PublicOnly>
          </AlertsProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
