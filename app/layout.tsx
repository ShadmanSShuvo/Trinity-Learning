import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import Link from "next/link";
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
  title: "Trinity Learning Platform",
  description: "AI-Powered Supplementary Learning Platform for University Courses",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {/* Global Navigation */}
        <nav className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
          <div className="container flex h-14 items-center justify-between">
            <Link href="/" className="flex items-center gap-2 font-bold text-lg">
              <span className="bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                Trinity
              </span>
            </Link>
            <div className="flex items-center gap-1">
              <Link href="/materials" className="px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                Materials
              </Link>
              <Link href="/chat" className="px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                Chat
              </Link>
              <Link href="/generate" className="px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                Generate
              </Link>
              <Link href="/cms" className="px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                CMS
              </Link>
            </div>
          </div>
        </nav>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
