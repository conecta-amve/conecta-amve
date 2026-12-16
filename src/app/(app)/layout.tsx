import Link from "next/link";
import { redirect } from "next/navigation";

import { Avatar } from "@/components/avatar";
import { LogoInicio } from "@/components/logo-inicio";
import { MenuInferior } from "@/components/menu-inferior";
import { MenuLateral } from "@/components/menu-lateral";
import { BotaoMensagens, NaoLidos } from "@/components/nao-lidos";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";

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

  // Bolinhas rosa em Mensagens e Alerta: calculadas na hora, nunca gravada.
  const supabase = await criarClienteSupabase();
  const [{ count: conversas }, { count: alertas }] = await Promise.all([
    supabase.from("minhas_conversas").select("id", { count: "exact", head: true }).gt("nao_lidas", 0),
    supabase.from("alertas").select("id", { count: "exact", head: true }).is("lido_em", null),
  ]);

  return (
    <NaoLidos usuario={sessao.usuario} inicial={{ alertas: alertas ?? 0, mensagens: conversas ?? 0 }}>
      {/*
        Casca com a altura exata da tela: quem rola é o conteúdo (main), não a página.
        Assim a barra do Safari não muda de tamanho e o menu fica sempre no mesmo lugar,
        tenha a tela muito ou pouco conteúdo.
      */}
      {/*
        Celular e tablet: coluna única com o menu flutuante embaixo.
        Computador (lg): menu lateral fixo à esquerda e conteúdo centralizado, sem o menu flutuante.
        A largura do conteúdo vem de --largura-app (globals.css), que cresce com a tela.
      */}
      <div className="flex h-dvh overflow-hidden">
        <MenuLateral veEquipe={sessao.veEquipe} />
        <div className="mx-auto flex h-dvh w-full max-w-[var(--largura-app)] min-w-0 flex-col overflow-hidden lg:max-w-none">
          <header className="z-20 h-[calc(74px+env(safe-area-inset-top))] shrink-0 border-b border-borda bg-fundo/95 pt-[env(safe-area-inset-top)] backdrop-blur-md">
            <div className="mx-auto flex h-full w-full max-w-[var(--largura-app)] items-center justify-between px-5 lg:justify-end">
              <span className="lg:hidden">
                <LogoInicio />
              </span>
              <div className="flex items-center gap-3">
                <BotaoMensagens />
                <Link href="/perfil" aria-label="Meu perfil" className="rounded-full ring-2 ring-reuniao">
                  <Avatar nome={sessao.nome} foto={sessao.foto} tamanho="p" />
                </Link>
              </div>
            </div>
          </header>
          <main className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain pb-32 lg:pb-16">
            <div className="mx-auto w-full max-w-[var(--largura-app)]">{children}</div>
          </main>
          <MenuInferior />
        </div>
      </div>
    </NaoLidos>
  );
}
