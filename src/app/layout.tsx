import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Montserrat, Quicksand } from "next/font/google";

import { marca } from "@/config/marca";
import { COOKIE_TEMA, lerTema } from "@/lib/tema";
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

const FUNDO_CLARO = "#F5F3F8";

export async function generateViewport(): Promise<Viewport> {
  const tema = lerTema((await cookies()).get(COOKIE_TEMA)?.value);
  const themeColor =
    tema === "auto"
      ? [
          { media: "(prefers-color-scheme: light)", color: FUNDO_CLARO },
          { media: "(prefers-color-scheme: dark)", color: marca.cores.fundo },
        ]
      : tema === "claro"
        ? FUNDO_CLARO
        : marca.cores.fundo;
  return { themeColor, colorScheme: tema === "auto" ? "dark light" : tema === "claro" ? "light" : "dark", viewportFit: "cover" };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Tema escolhido em Configurações (por aparelho). As cores mudam só por variáveis CSS.
  const tema = lerTema((await cookies()).get(COOKIE_TEMA)?.value);
  return (
    <html lang="pt-BR" data-tema={tema} className={`${montserrat.variable} ${quicksand.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
