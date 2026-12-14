import type { Metadata, Viewport } from "next";
import { Montserrat, Quicksand } from "next/font/google";

import { marca } from "@/config/marca";
import "./globals.css";

const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], weight: ["600", "700", "800"] });
const quicksand = Quicksand({ variable: "--font-quicksand", subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: { default: marca.nome, template: `%s | ${marca.nome}` },
  description: marca.descricao,
  applicationName: marca.nome,
  appleWebApp: { capable: true, title: marca.nomeCurto, statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: marca.cores.fundo,
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${montserrat.variable} ${quicksand.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
