import type { Metadata, Viewport } from "next";
import { PwaRegister } from "./PwaRegister";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gestión Docente — Aula Primaria",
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
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
