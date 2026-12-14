import type { MetadataRoute } from "next";

import { marca } from "@/config/marca";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: marca.nome,
    short_name: marca.nomeCurto,
    description: marca.descricao,
    lang: "pt-BR",
    start_url: "/inicio",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: marca.cores.fundo,
    theme_color: marca.cores.fundo,
    icons: [
      { src: "/icone-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icone-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
