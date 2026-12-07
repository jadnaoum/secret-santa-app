import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { PwaInstallListener } from "@/components/pwa-install-listener";
import { OpenUrlListener } from "@/components/open-url-listener";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Secret Santa",
  description: "Your Secret Santa gift exchange",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Secret Santa",
  },
};

export const viewport: Viewport = {
  themeColor: "#0A1324",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="apple-touch-icon" href="/icon-192.png" />
        {/* Chrome can offer "Install app" before React loads — keep the event so
            the setup pop-up can turn it into a one-tap button (setup-guide.tsx). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__installPrompt=e;window.dispatchEvent(new Event("installpromptchange"))});`,
          }}
        />
      </head>
      <body className={`${geistSans.variable} font-sans antialiased`}>
        <PwaInstallListener />
        <OpenUrlListener />
        {children}
      </body>
    </html>
  );
}
