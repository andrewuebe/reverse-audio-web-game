import type { Metadata, Viewport } from "next";
import { Roboto } from "next/font/google";
import localFont from "next/font/local";
import { ServiceWorkerRegistration } from "@/components/pwa/ServiceWorkerRegistration";
import "./globals.css";

// Fonts (spec 16 section 3). All self-hosted at build time by next/font (no runtime
// requests to Google). Roboto is the UI face: font-sans and font-display.
const roboto = Roboto({
  variable: "--font-roboto",
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  display: "swap",
});

// AV Estiana ships only Regular and Bold Oblique. Each file is declared as its own
// family covering the whole weight range with style "normal", so the browser never
// synthesises a faux bold or faux italic whatever weight class sits next to it.
// font-brand = Bold Oblique (the "moment" voice).
const estianaBold = localFont({
  src: "./fonts/Estiana-BoldOblique.otf",
  variable: "--font-estiana-bold",
  weight: "400 900",
  style: "normal",
  display: "swap",
});

// font-quote = Regular (the "what was actually said" voice).
const estiana = localFont({
  src: "./fonts/Estiana.otf",
  variable: "--font-estiana",
  weight: "400 900",
  style: "normal",
  display: "swap",
});

const DESCRIPTION =
  "The pass-the-phone party game where you imitate your friends' voices played backwards.";

// Icons come from file conventions (favicon.ico, icon.svg, apple-icon.png) and
// the manifest from manifest.ts; Next links both automatically.
export const metadata: Metadata = {
  title: "BackWords",
  description: DESCRIPTION,
  applicationName: "BackWords",
  appleWebApp: {
    capable: true,
    title: "BackWords",
    statusBarStyle: "default", // black-translucent would put white status text on cream
  },
  formatDetection: { telephone: false },
  openGraph: {
    type: "website",
    siteName: "BackWords",
    title: "BackWords",
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary",
    title: "BackWords",
    description: DESCRIPTION,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1, // pinch-zoom stays allowed (a11y); touch-action blocks double-tap zoom
  viewportFit: "cover",
  colorScheme: "light",
  themeColor: "#F9F5EE", // = --color-bg
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${roboto.variable} ${estianaBold.variable} ${estiana.variable}`}>
      <body>
        {children}
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
