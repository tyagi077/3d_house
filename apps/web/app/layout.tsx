import type { Metadata, Viewport } from "next";
import { Baloo_2, Nunito } from "next/font/google";
import { SITE_URL } from "@/lib/config";
import "./globals.css";

const baloo = Baloo_2({ subsets: ["latin", "devanagari"], weight: ["600", "700", "800"], variable: "--font-baloo" });
const nunito = Nunito({ subsets: ["latin"], weight: ["400", "600", "700", "800"], variable: "--font-nunito" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Dreamer City — Your Home. Your City.", template: "%s · Dreamer City" },
  description:
    "A 3D city where every house is a hand-made model of a real home. Explore the city, find your friends and add your own house.",
  openGraph: { title: "Dreamer City", description: "Your Home. Your City.", type: "website" },
};

export const viewport: Viewport = {
  themeColor: "#ff6a3d",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${baloo.variable} ${nunito.variable}`}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
