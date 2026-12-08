import type { Metadata } from "next";
import "./estilo.css";
import { SITE_URL } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Borsoi Motos Shineray", template: "%s · Borsoi Motos Shineray" },
  icons: { icon: "/favicon.png", apple: "/apple-touch-icon.png" },
};

export default function Raiz({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
