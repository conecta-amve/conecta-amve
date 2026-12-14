import Link from "next/link";
import { redirect } from "next/navigation";

import { Avatar } from "@/components/avatar";
import { IconeMensagem } from "@/components/icones";
import { Logo } from "@/components/logo";
import { MenuInferior } from "@/components/menu-inferior";
import { carregarSessao } from "@/lib/sessao";

/**
 * Área logada: cabeçalho fixo (logo, mensagens, perfil) e menu flutuante embaixo.
 * Quem ainda está com senha temporária vai primeiro criar a sua.
 */
export default async function LayoutApp({ children }: LayoutProps<"/">) {
  const sessao = await carregarSessao();
  if (!sessao) redirect("/entrar");
  // Inativado com a sessão ainda aberta: sai na próxima tela (o Auth já bloqueia novos logins).
  if (!sessao.ativo) redirect("/sair");
  if (sessao.senhaTemporaria) redirect("/trocar-senha");

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <header className="sticky top-0 z-20 flex h-[74px] shrink-0 items-center justify-between border-b border-borda bg-fundo/95 px-5 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <Link href="/inicio" aria-label="Conecta AMVE, início">
          <Logo altura={46} />
        </Link>
        <div className="flex items-center gap-3">
          <Link
            href="/mensagens"
            aria-label="Mensagens"
            className="flex size-[46px] items-center justify-center rounded-full bg-[#2A2929]"
          >
            <IconeMensagem />
          </Link>
          <Link href="/perfil" aria-label="Meu perfil" className="rounded-full">
            <Avatar nome={sessao.nome} foto={sessao.foto} tamanho="p" />
          </Link>
        </div>
      </header>
      <main className="flex-1 pb-32">{children}</main>
      <MenuInferior />
    </div>
  );
}
