import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
// DEMO ONLY: Import banner server untuk mode demo
import { DemoModeServerBanner } from "@/components/demo/DemoModeServerBanner";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Booking Travel Mahasiswa Unsri",
  description: "Sistem Booking Travel Mahasiswa Unsri (Palembang - Indralaya)",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans antialiased bg-cream text-stone-900">
        {/* DEMO ONLY: Hanya dirender apabila DEMO_MODE=true di .env */}
        <DemoModeServerBanner />
        {children}
      </body>
    </html>
  );
}
