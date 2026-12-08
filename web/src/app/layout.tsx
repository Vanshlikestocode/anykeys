import type { Metadata, Viewport } from "next"; import { Bodoni_Moda, Hanken_Grotesk } from "next/font/google"; import "./globals.css"; import { SITE } from "@/site";
const loud = Bodoni_Moda({ subsets: ["latin"], axes: ["opsz"], variable: "--loud", display: "swap" }); const plain = Hanken_Grotesk({ subsets: ["latin"], variable: "--plain", display: "swap" });
const description = "Tap, slide or press one button. A small AI on your device turns it into piano, then answers you.";
export const metadata: Metadata = { metadataBase: new URL(SITE), title: "Anykeys: anybody can play", description, openGraph: { title: "Anykeys: anybody can play", description, siteName: "Anykeys", type: "website" }, twitter: { card: "summary_large_image" } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#06402f" };
export default function L({ children }: { children: React.ReactNode }) { return <html lang="en" className={`${loud.variable} ${plain.variable}`}><body>{children}</body></html>; }
