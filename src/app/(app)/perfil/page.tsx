import type { Metadata } from "next";

import { Avatar } from "@/components/avatar";
import { BotaoSair } from "@/components/botao-sair";
import {
  IconeAgenda,
  IconeConquista,
  IconeEquipe,
  IconeInfo,
  IconeMensagem,
  IconePessoa,
  IconeTarefa,
} from "@/components/icones";
import { ListaOpcoes } from "@/components/lista-opcoes";
import { carregarSessao } from "@/lib/sessao";

export const metadata: Metadata = { title: "Meu perfil" };

const PAPEL = { coordenador: "Coordenador", embaixador: "Embaixador" } as const;

export default async function Perfil() {
  const sessao = await carregarSessao();
  if (!sessao) return null;

  const coordena = sessao.grupos.filter((g) => g.papel === "coordenador").length;
  const embaixa = sessao.grupos.length - coordena;
  const resumo = [
    sessao.ehAdmin ? "Admin" : null,
    coordena ? `Coordenador em ${coordena}` : null,
    embaixa ? `Embaixador em ${embaixa}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <section className="flex flex-col items-center gap-2.5 border-b-[6px] border-white px-7 pt-7 pb-6">
        <Avatar nome={sessao.nome} foto={sessao.foto} tamanho="g" />
        <h1 className="font-corpo text-[26px] font-medium">{sessao.nome}</h1>
        {resumo ? (
          <span className="rounded-full bg-roxo px-3.5 py-1.5 text-[13px] font-semibold">{resumo}</span>
        ) : null}
      </section>

      <ListaOpcoes
        rotulo="Opções do perfil"
        opcoes={[
          { rotulo: "Meus dados", href: "/perfil/dados", icone: <IconePessoa /> },
          { rotulo: "Minha agenda", href: "/agenda", icone: <IconeAgenda className="size-5" /> },
          { rotulo: "Minhas tarefas", href: "/perfil/tarefas", icone: <IconeTarefa /> },
          { rotulo: "Minhas conquistas", href: "/perfil/conquistas", icone: <IconeConquista /> },
          { rotulo: "Mensagens", href: "/mensagens", icone: <IconeMensagem className="size-5" /> },
        ]}
      />

      <section aria-labelledby="meus-grupos" className="px-5">
        <h2
          id="meus-grupos"
          className="flex min-h-[60px] items-center gap-4 border-b border-[#2A2929] px-2 font-corpo text-[17px] font-medium"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-roxo">
            <IconeEquipe />
          </span>
          <span className="flex flex-col">
            Meus grupos
            <span className="text-xs text-mutado">
              {sessao.grupos.length === 1 ? "1 grupo" : `${sessao.grupos.length} grupos`}
            </span>
          </span>
        </h2>
        <ul>
          {sessao.grupos.map((g) => (
            <li
              key={g.id}
              className="flex min-h-[52px] items-center gap-2.5 border-b border-[#2A2929] bg-[#1E1A22] pr-2 pl-16 font-semibold"
            >
              <span className="flex-1">{g.nome}</span>
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] ${g.papel === "coordenador" ? "bg-roxo" : "bg-[#3A3939]"}`}
              >
                {PAPEL[g.papel]}
              </span>
            </li>
          ))}
          {sessao.grupos.length ? null : (
            <li className="border-b border-[#2A2929] py-4 pl-16 text-sm text-mutado">
              Você ainda não está em nenhum grupo.
            </li>
          )}
        </ul>
      </section>

      <ListaOpcoes
        rotulo="Sobre"
        opcoes={[{ rotulo: "Sobre o app", href: "/sobre", icone: <IconeInfo />, neutro: true }]}
      />
      <BotaoSair />
    </>
  );
}
