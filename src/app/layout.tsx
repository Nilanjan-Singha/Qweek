import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Qweek — Calm Weekly Planner",
  description:
    "A free, calm weekly planner with recurring tasks, subtasks, time-blocking, focus timer, and Google Calendar sync.",
  applicationName: "Qweek",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Qweek",
  },
  openGraph: {
    title: "Qweek — Calm Weekly Planner",
    description:
      "A free, calm weekly planner with recurring tasks, subtasks, time-blocking, focus timer, and Google Calendar sync.",
    siteName: "Qweek",
    images: [{ url: "/logo.png", width: 512, height: 512, alt: "Qweek logo" }],
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Qweek — Calm Weekly Planner",
    description:
      "A free, calm weekly planner with recurring tasks, subtasks, time-blocking, focus timer, and Google Calendar sync.",
    images: ["/logo.png"],
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans bg-canvas text-ink transition-colors duration-200">
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
