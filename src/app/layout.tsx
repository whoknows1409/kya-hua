import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { Mukta, Teko } from "next/font/google";
import "./globals.css";

const teko = Teko({ variable: "--font-teko", subsets: ["latin", "devanagari"], weight: "variable" });
const mukta = Mukta({ variable: "--font-mukta", subsets: ["latin", "devanagari"], weight: ["400", "500", "600", "700"] });

// The public address, so shared links get a full URL for their preview image.
// Vercel provides its production domain at build time; locally it's localhost.
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Kya Hua? — the match, explained for the friend on the couch",
  description:
    "A second-screen companion for occasional cricket fans: live stakes, the story of the match and a one-tap catch-up, in English, Hindi, Marathi or Hinglish.",
  applicationName: "Kya Hua?",
};

export const viewport: Viewport = {
  themeColor: "#0f2a20",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${teko.variable} ${mukta.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
