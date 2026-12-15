"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { Logo } from "@/components/logo";

/**
 * Logo do topo: sempre leva para o Início. Já no Início, volta ao topo da tela
 * e atualiza o conteúdo (quem rola é o <main>, não a página).
 */
export function LogoInicio() {
  const caminho = usePathname();
  const router = useRouter();

  return (
    <Link
      href="/inicio"
      aria-label="Conecta AMVE, início"
      className="-my-2 -ml-2 flex items-center py-2 pl-2"
      onClick={(evento) => {
        document.querySelector("main")?.scrollTo({ top: 0, behavior: "smooth" });
        if (caminho === "/inicio") {
          evento.preventDefault();
          router.refresh();
        }
      }}
    >
      <Logo altura={38} />
    </Link>
  );
}
