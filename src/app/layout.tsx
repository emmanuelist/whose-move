import type { Metadata, Viewport } from "next";
import { Alegreya, Alegreya_Sans } from "next/font/google";
import site from "@/lib/site.json";
import "./globals.css";

const display = Alegreya({ subsets: ["latin"], weight: "800", variable: "--font-display" });
const text = Alegreya_Sans({ subsets: ["latin"], weight: ["400", "500", "700", "800"], variable: "--font-text" });

const host =
  process.env.VERCEL_ENV === "production" ? process.env.VERCEL_PROJECT_PRODUCTION_URL : process.env.VERCEL_URL;

const preview = { url: "/previews/whose-move.jpg", width: 1200, height: 630, alt: "Five homes on a street at dusk. One has its door open and its lights on." };

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : `http://localhost:${process.env.PORT ?? 3000}`),
  title: "Whose Move: find what your house chain is waiting for",
  description: site.claim,
  robots: { index: false, follow: false },
  openGraph: { title: site.name, description: site.claim, type: "website", images: [preview] },
  twitter: { card: "summary_large_image", title: site.name, images: [preview] },
};

export const viewport: Viewport = { themeColor: site.themeColor };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-GB" className={`${display.variable} ${text.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
