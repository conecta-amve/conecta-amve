import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Montserrat, Quicksand } from "next/font/google";

import { Abertura } from "@/components/abertura";
import { marca } from "@/config/marca";
import { COOKIE_TEMA, lerTema } from "@/lib/tema";
import "./globals.css";

const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], weight: ["400", "500", "600"] });
const quicksand = Quicksand({ variable: "--font-quicksand", subsets: ["latin"], weight: ["400", "500", "600"] });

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
  const themeColor = tema === "claro" ? FUNDO_CLARO : marca.cores.fundo;
  return { themeColor, colorScheme: tema === "claro" ? "light" : "dark", viewportFit: "cover" };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Tema escolhido em Configurações (por aparelho). As cores mudam só por variáveis CSS.
  const tema = lerTema((await cookies()).get(COOKIE_TEMA)?.value);
  return (
    <html lang="pt-BR" data-tema={tema} className={`${montserrat.variable} ${quicksand.variable} h-full antialiased`}>
      <head>
        {/*
          O Chrome avisa uma única vez, logo no carregamento, que o app pode ser instalado.
          Guardamos o evento para o aviso "Instalar o app" do Início usar depois.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__instalarApp=e;window.dispatchEvent(new Event('instalar-app'))});",
          }}
        />
      </head>
      <body className="flex min-h-full flex-col">
        <Abertura />
        {children}
      </body>
    </html>
  );
}
