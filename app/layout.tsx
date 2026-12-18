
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
  metadataBase: new URL("https://billu-ai-chi.vercel.app"),
  title: {
    default: "BILLU AI – Your World. Your AI.",
    template: "%s | BILLU AI",
  },
  description:
    "Meet BILLU AI – your intelligent AI platform for chatting, creativity, image tools, PDFs and more.",
  applicationName: "BILLU AI",
  openGraph: {
    type: "website",
    url: "https://billu-ai-chi.vercel.app",
    siteName: "BILLU AI",
    title: "BILLU AI – Your World. Your AI.",
    description:
      "Your intelligent AI platform for chatting, creativity and more.",
    images: [
      {
        url: "/billu-og.png",
        width: 1648,
        height: 928,
        alt: "BILLU AI – Your World. Your AI.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "BILLU AI – Your World. Your AI.",
    description:
      "Your intelligent AI platform for chatting, creativity and more.",
    images: ["/billu-og.png"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
