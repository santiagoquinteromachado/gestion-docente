import type { Metadata, Viewport } from "next";
import {
  Commissioner,
  Red_Hat_Display,
  Source_Code_Pro,
} from "next/font/google";
import { PwaRegister } from "./PwaRegister";
import "./globals.css";

const redHatDisplay = Red_Hat_Display({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-red-hat-display",
  display: "swap",
});

const commissioner = Commissioner({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-commissioner",
  display: "swap",
});

const sourceCodePro = Source_Code_Pro({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-source-code-pro",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Aula Clara — Gestión Docente",
  description:
    "Asistencia rápida, observaciones de aula y planeación semanal para docentes de primaria.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Mis Clases",
  },
  icons: {
    icon: "/icons/icon-192.svg",
    apple: "/icons/icon-192.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#3B82F6",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`h-full antialiased ${redHatDisplay.variable} ${commissioner.variable} ${sourceCodePro.variable}`}
    >
      <body className="min-h-full flex flex-col bg-light-surface text-light-on-surface font-body">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
