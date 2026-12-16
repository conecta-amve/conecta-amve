import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { apagarEvento } from "@/app/(app)/agenda/actions";
import { IconeAgenda, IconeConquista, IconeEquipe, IconeMensagem, IconeNoticia, IconeSeta, IconeTarefa } from "@/components/icones";
import { CAMPOS_AGENDA, formatarDia, formatarHora, inicioDeHoje, NOME_TIPO, type ItemAgenda } from "@/lib/eventos";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Gestão" };

const EM_BREVE = ["Atas e check-in", "Biblioteca"];

/**
 * Cadastros de Admin e coordenadores num lugar só. Os mesmos cadastros também
 * abrem onde fazem sentido (o + da Agenda, por exemplo).
 */
export default async function Gestao() {
  const sessao = await carregarSessao();
  if (!sessao?.veEquipe) redirect("/menu");

  // Admin vê tudo o que não é pessoal; coordenador, o que ele criou. Quem pode apagar a RLS decide.
  const supabase = await criarClienteSupabase();
  let consulta = supabase
    .from("agenda")
    .select(CAMPOS_AGENDA)
    .neq("alcance", "pessoal")
    .gte("inicio", inicioDeHoje())
    .order("inicio")
    .limit(50);
  if (!sessao.ehAdmin) consulta = consulta.eq("criado_por", sessao.usuario);
  const { data: eventos } = await consulta.returns<ItemAgenda[]>();
  // Sugestões novas: contadas na hora, só para o Admin.
  const novas = sessao.ehAdmin
    ? ((await supabase.from("sugestoes").select("id", { count: "exact", head: true }).eq("situacao", "nova")).count ?? 0)
    : 0;

  const atalhos = [
    {
      href: "/agenda/novo",
      rotulo: "Novo evento ou reunião",
      detalhe: sessao.ehAdmin ? "Para todos, grupos ou pessoas" : "Para o seu grupo",
      icone: <IconeAgenda className="size-5" />,
    },
    {
      href: "/noticias/nova",
      rotulo: "Nova notícia",
      detalhe: sessao.ehAdmin ? "Para todos ou grupos" : "Para o seu grupo",
      icone: <IconeNoticia />,
    },
    {
      href: "/tarefas?aba=passei",
      rotulo: "Tarefas",
      detalhe: "Passar e acompanhar tarefas",
      icone: <IconeTarefa />,
    },
    {
      href: "/equipe",
      rotulo: sessao.ehAdmin ? "Grupos e pessoas" : "Pessoas do grupo",
      detalhe: "Cadastro e senha temporária",
      icone: <IconeEquipe />,
    },
    ...(sessao.ehAdmin
      ? [
          {
            href: "/gestao/formatos",
            rotulo: "Formatos de evento",
            detalhe: "Café & Conexões, Innovation Day...",
            icone: <IconeAgenda className="size-5" />,
          },
          {
            href: "/gestao/programa",
            rotulo: "Programa 2027",
            detalhe: "Papéis, objetivos, prioridades e frentes",
            icone: <IconeConquista />,
          },
          {
            href: "/gestao/sobre",
            rotulo: "Sobre o app",
            detalhe: "Texto da tela Sobre, com formatação",
            icone: <IconeNoticia />,
          },
          {
            href: "/gestao/sugestoes",
            rotulo: "Sugestões",
            detalhe: novas ? `${novas} ${novas === 1 ? "nova" : "novas"} para ler` : "Ideias de melhoria do app",
            icone: <IconeMensagem className="size-5" />,
          },
          {
            href: "/gestao/metas",
            rotulo: "Metas 2027",
            detalhe: "Alvos por grupo e realizado das manuais",
            icone: <IconeConquista />,
          },
        ]
      : []),
  ];

  return (
    <div className="px-5 pt-6">
      <h1 className="px-2 text-xl font-semibold">Gestão</h1>
      <p className="px-2 pt-1 text-sm text-mutado">
        {sessao.ehAdmin ? "Você é Admin: vê os cadastros de todo o programa." : "Cadastros dos grupos que você coordena."}
      </p>

      <nav aria-label="Cadastros" className="mt-4 flex flex-col">
        {atalhos.map((a) => (
          <Link
            key={a.href}
            href={a.href}
            className="flex min-h-[64px] items-center gap-4 border-b border-linha px-2 text-[17px] font-medium"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-roxo">{a.icone}</span>
            <span className="flex flex-1 flex-col">
              {a.rotulo}
              <span className="text-xs text-mutado">{a.detalhe}</span>
            </span>
            <IconeSeta className="size-[18px] text-apagado" />
          </Link>
        ))}
        {EM_BREVE.map((rotulo) => (
          <div key={rotulo} className="flex min-h-[56px] items-center gap-4 border-b border-linha px-2 text-[17px] font-medium text-mutado">
            <span className="size-10 shrink-0 rounded-xl bg-elevado" aria-hidden="true" />
            <span className="flex-1">{rotulo}</span>
            <span className="text-xs">em breve</span>
          </div>
        ))}
      </nav>

      <section aria-labelledby="proximos" className="mt-8 px-2">
        <h2 id="proximos" className="font-corpo text-[17px] font-semibold">
          {sessao.ehAdmin ? "Próximos eventos e reuniões" : "O que você agendou"}
        </h2>
        {eventos?.length ? (
          <ul className="mt-2 flex flex-col">
            {eventos.map((e) => (
              <li key={e.id} className="flex items-center gap-3 border-b border-borda py-3">
                <div className="flex flex-1 flex-col">
                  <span className="text-xs text-mutado">
                    {NOME_TIPO[e.tipo]} · {formatarDia(e.inicio)} · {formatarHora(e.inicio)}
                  </span>
                  <span className="font-medium">{e.titulo}</span>
                </div>
                <Link
                  href={`/agenda/${e.id}/editar`}
                  className="flex h-9 items-center rounded-lg border border-borda px-3 text-xs font-semibold"
                >
                  Editar
                </Link>
                {/* Confirmação em dois toques, sem depender de JavaScript. */}
                <details className="group relative">
                  <summary className="flex h-9 cursor-pointer list-none items-center rounded-lg border border-borda px-3 text-xs font-semibold text-mutado group-open:hidden">
                    Apagar
                  </summary>
                  <form action={apagarEvento}>
                    <input type="hidden" name="evento" value={e.id} />
                    <button type="submit" className="h-9 rounded-lg bg-erro/20 px-3 text-xs font-semibold text-erro ring-1 ring-erro">
                      Confirmar
                    </button>
                  </form>
                </details>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-mutado">Nada agendado daqui para frente.</p>
        )}
      </section>
    </div>
  );
}
