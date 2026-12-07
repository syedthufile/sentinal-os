import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Climate Sentinel AI OS",
  description: "A cinematic, futuristic AI climate intelligence operating system.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} dark`}>
      <body className="min-h-screen text-slate-200 antialiased overflow-hidden selection:bg-cyan-900/50">
        <div className="flex h-screen w-full relative">
          {/* We'll add the Sidebar and main content here */}
          {children}
        </div>
      </body>
    </html>
  );
}
