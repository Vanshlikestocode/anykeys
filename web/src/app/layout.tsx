import type { Metadata, Viewport } from "next"; import { Anybody, Hanken_Grotesk } from "next/font/google"; import "./globals.css";
const loud = Anybody({ subsets: ["latin"], axes: ["wdth"], variable: "--loud", display: "swap" }); const plain = Hanken_Grotesk({ subsets: ["latin"], variable: "--plain", display: "swap" });
export const metadata: Metadata = { title: "Easy Instrument: anybody can play", description: "Tap, slide or press one button. A small AI on your device turns it into piano, then answers you." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#79c9ae" };
export default function L({ children }: { children: React.ReactNode }) { return <html lang="en" className={`${loud.variable} ${plain.variable}`}><body>{children}</body></html>; }
