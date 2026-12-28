import type { Metadata, Viewport } from "next";
import site from "@/lib/site.json";
import "./globals.css";

const host =
  process.env.VERCEL_ENV === "production" ? process.env.VERCEL_PROJECT_PRODUCTION_URL : process.env.VERCEL_URL;

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : `http://localhost:${process.env.PORT ?? 3000}`),
  title: site.name,
  robots: { index: false, follow: false },
  openGraph: { title: site.name, type: "website" },
  twitter: { card: "summary_large_image", title: site.name },
};

export const viewport: Viewport = { themeColor: site.themeColor };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-GB">
      <body className="antialiased">{children}</body>
    </html>
  );
}
