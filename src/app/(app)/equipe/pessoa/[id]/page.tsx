import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Avatar } from "@/components/avatar";
import { IconeVoltar } from "@/components/icones";
import { Interruptor } from "@/components/interruptor";
import { formatarDataHora } from "@/lib/eventos";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { alternarAtivoPessoa, excluirPessoa, tirarDoGrupo } from "../../actions";
import { EditarPessoa, IncluirNoGrupo, NovaSenha } from "../../formularios";

export const metadata: Metadata = { title: "Editar pessoa" };

type Vinculo = { grupo_id: string; papel: string; grupos: { nome: string } | null };
type Perfil = {
  id: string;
  nome: string;
  foto_url: string | null;
  eh_admin: boolean;
  ativo: boolean;
  primeiro_acesso_em: string | null;
  instituicao: string | null;
  helice: string | null;
  cidade: string | null;
  instagram: string | null;
  linkedin: string | null;
};

/** Perfil completo de uma pessoa, editado pelo Admin: dados, grupos, senha, ativo e exclusão. */
export default async function EditarPessoaPagina({ params, searchParams }: PageProps<"/equipe/pessoa/[id]">) {
  const { id } = await params;
  const { erro } = await searchParams;
  const sessao = await carregarSessao();
  if (!sessao?.ehAdmin) notFound();

  const supabase = await criarClienteSupabase();
  const [{ data: pessoa }, { data: contato }, { data: vinculos }, { data: grupos }] = await Promise.all([
    supabase
      .from("perfis")
      .select("id, nome, foto_url, eh_admin, ativo, primeiro_acesso_em, instituicao, helice, cidade, instagram, linkedin")
      .eq("id", id)
      .maybeSingle<Perfil>(),
    supabase.from("perfis_contato").select("email, telefone, nascimento").eq("usuario_id", id).maybeSingle(),
    supabase.from("membros_grupo").select("grupo_id, papel, grupos(nome)").eq("usuario_id", id).returns<Vinculo[]>(),
    supabase.from("grupos").select("id, nome").eq("ativo", true).order("nome"),
  ]);
  if (!pessoa) notFound();

  const estou = new Set((vinculos ?? []).map((v) => v.grupo_id));
  const eu = pessoa.id === sessao.usuario;
  const nome = pessoa.nome || "Sem nome";

  return (
    <div className="px-5 pt-4 pb-6">
      <Link href="/equipe?aba=pessoa" className="-ml-1 flex h-11 items-center gap-1 text-sm text-mutado">
        <IconeVoltar className="size-5" /> Pessoas
      </Link>
      <div className="mt-1 flex items-center gap-3 px-2">
        <Avatar nome={nome} foto={pessoa.foto_url} tamanho="p" />
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="truncate text-xl font-semibold">{nome}</h1>
          <span className="text-xs text-mutado">
            {pessoa.primeiro_acesso_em ? `1º acesso: ${formatarDataHora(pessoa.primeiro_acesso_em)}` : "Ainda não entrou no app"}
          </span>
        </div>
        {eu ? null : pessoa.primeiro_acesso_em ? (
          <Interruptor acao={alternarAtivoPessoa} id={pessoa.id} ativo={pessoa.ativo} rotulo={nome} />
        ) : (
          <span className="rounded-full border border-linha-forte px-2.5 py-1 text-[11px] font-semibold text-suave">Aguardando</span>
        )}
      </div>
      {pessoa.eh_admin ? <p className="px-2 text-sm text-roxo-claro">Admin</p> : null}

      <section className="mt-5 rounded-2xl bg-superficie p-5 ring-1 ring-borda">
        <EditarPessoa
          pessoa={{
            id: pessoa.id,
            nome: pessoa.nome,
            email: contato?.email ?? "",
            nascimento: contato?.nascimento ?? "",
            instituicao: pessoa.instituicao ?? "",
            helice: pessoa.helice ?? "",
            cidade: pessoa.cidade ?? "",
            telefone: contato?.telefone ?? "",
            instagram: pessoa.instagram ?? "",
            linkedin: pessoa.linkedin ?? "",
          }}
        />
        <p className="mt-3 text-xs text-mutado">A foto só a própria pessoa troca, em Meus dados.</p>
        {eu ? null : (
          <div className="mt-4 border-t border-borda pt-3">
            <NovaSenha usuario={pessoa.id} nome={nome} />
          </div>
        )}
      </section>

      <section className="mt-6">
        <h2 className="px-2 font-corpo text-[17px] font-semibold">Grupos</h2>
        <ul className="mt-2 flex flex-col">
          {(vinculos ?? []).map((v) => (
            <li key={v.grupo_id} className="flex items-center gap-3 border-b border-linha px-2 py-3">
              <span className="flex-1 font-medium">{v.grupos?.nome}</span>
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${v.papel === "coordenador" ? "bg-roxo" : "bg-elevado"}`}>
                {v.papel === "coordenador" ? "Coordenador" : "Embaixador"}
              </span>
              <form action={tirarDoGrupo}>
                <input type="hidden" name="usuario" value={pessoa.id} />
                <input type="hidden" name="grupo" value={v.grupo_id} />
                <button type="submit" className="h-9 rounded-lg border border-borda px-3 text-xs font-semibold text-mutado">
                  Tirar
                </button>
              </form>
            </li>
          ))}
          {vinculos?.length ? null : <li className="px-2 py-3 text-sm text-mutado">Ainda não está em nenhum grupo.</li>}
        </ul>
        <div className="mt-4 rounded-2xl bg-superficie p-5 ring-1 ring-borda">
          <IncluirNoGrupo usuario={pessoa.id} grupos={(grupos ?? []).filter((g) => !estou.has(g.id))} />
        </div>
      </section>

      {eu ? null : (
        <section className="mt-8 rounded-2xl p-5 ring-1 ring-erro/50">
          <h2 className="font-semibold text-erro">Excluir pessoa</h2>
          <p className="mt-1 text-sm text-mutado">
            Apaga a conta e tira a pessoa dos grupos, tarefas e conversas. O que ela já escreveu ou publicou (mensagens, eventos, notícias) fica sem autor. Não dá para desfazer.
          </p>
          {erro === "excluir" ? (
            <p role="alert" className="mt-2 text-sm text-erro">
              Não foi possível excluir. Tente de novo.
            </p>
          ) : null}
          <details className="group mt-4">
            <summary className="flex h-10 w-fit cursor-pointer list-none items-center rounded-lg border border-erro px-4 text-sm font-semibold text-erro group-open:hidden">
              Excluir {nome}
            </summary>
            <form action={excluirPessoa} className="flex flex-col gap-2">
              <p className="text-sm">Tem certeza? A exclusão é definitiva.</p>
              <input type="hidden" name="id" value={pessoa.id} />
              <button type="submit" className="h-11 rounded-lg bg-erro/20 px-4 text-sm font-semibold text-erro ring-1 ring-erro">
                Confirmar: excluir de vez
              </button>
            </form>
          </details>
        </section>
      )}
    </div>
  );
}
