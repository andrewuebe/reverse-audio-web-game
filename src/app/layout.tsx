import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import { ServiceWorkerRegistration } from "@/components/pwa/ServiceWorkerRegistration";
import "./globals.css";

// Self-hosted at build time by next/font (no runtime requests to Google).
const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
  display: "swap",
});

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  display: "swap",
});

const DESCRIPTION =
  "The pass-the-phone party game where you imitate your friends' voices played backwards.";

// Icons come from file conventions (favicon.ico, icon.svg, apple-icon.png) and
// the manifest from manifest.ts; Next links both automatically.
export const metadata: Metadata = {
  title: "Backtalk",
  description: DESCRIPTION,
  applicationName: "Backtalk",
  appleWebApp: {
    capable: true,
    title: "Backtalk",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
  openGraph: {
    type: "website",
    siteName: "Backtalk",
    title: "Backtalk",
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary",
    title: "Backtalk",
    description: DESCRIPTION,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1, // pinch-zoom stays allowed (a11y); touch-action blocks double-tap zoom
  viewportFit: "cover",
  colorScheme: "dark",
  themeColor: "#140c2b", // = --color-bg
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fredoka.variable} ${nunito.variable}`}>
      <body>
        {children}
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
