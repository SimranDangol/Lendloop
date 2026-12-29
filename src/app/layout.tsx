import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "LendLoop — Neighborhood Tool-Lending Board",
  description:
    "Borrow what you need. Lend what you don't. A simple neighborhood board for sharing tools with automated reminders.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-[#F7F5F0] font-sans text-[#171717] antialiased selection:bg-[#1D5C43]/15 selection:text-[#1D5C43]">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
