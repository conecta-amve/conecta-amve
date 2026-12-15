import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { MatrizHelices } from "@/components/helices";
import { IconeSeta } from "@/components/icones";
import { Interruptor } from "@/components/interruptor";
import { formatarDataHora } from "@/lib/eventos";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { alternarAtivoGrupo, alternarAtivoPessoa } from "./actions";
import { NovaPessoa, NovaSenha, NovoGrupo } from "./formularios";

export const metadata: Metadata = { title: "Pessoas e grupos" };

type Perfil = { id: string; nome: string; eh_admin: boolean; ativo: boolean; primeiro_acesso_em: string | null; helice: string | null };
type Membro = { grupo_id: string; usuario_id: string; papel: "coordenador" | "embaixador" };
type Grupo = { id: string; nome: string; cidade: string | null; ativo: boolean };

const ABA = "h-11 flex-1 rounded-full border text-center text-sm leading-11 font-semibold tracking-wide";

/**
 * Pessoas e grupos, em duas abas. Admin vê e edita tudo; coordenador vê as pessoas dos
 * grupos que coordena e gera senha para os embaixadores delas. A RLS confere cada ação.
 */
export default async function Equipe({ searchParams }: PageProps<"/equipe">) {
  const sessao = await carregarSessao();
  if (!sessao?.veEquipe) redirect("/menu");
  const { aba: abaPedida, excluido } = await searchParams;
  const ehAdmin = sessao.ehAdmin;
  const aba = ehAdmin && abaPedida === "grupo" ? "grupo" : "pessoa";

  const supabase = await criarClienteSupabase();
  const [{ data: grupos }, { data: membros }, { data: perfis }] = await Promise.all([
    supabase.from("grupos").select("id, nome, cidade, ativo").order("nome").returns<Grupo[]>(),
    supabase.from("membros_grupo").select("grupo_id, usuario_id, papel").returns<Membro[]>(),
    supabase.from("perfis").select("id, nome, eh_admin, ativo, primeiro_acesso_em, helice").order("nome").returns<Perfil[]>(),
  ]);

  const coordeno = new Set(sessao.grupos.filter((g) => g.papel === "coordenador").map((g) => g.id));
  const nomeGrupo = new Map((grupos ?? []).map((g) => [g.id, g.nome]));
  const membrosDe = (usuario: string) => (membros ?? []).filter((m) => m.usuario_id === usuario);

  // Coordenador vê só quem está nos grupos que ele coordena.
  const pessoas = (perfis ?? []).filter((p) => ehAdmin || membrosDe(p.id).some((m) => coordeno.has(m.grupo_id)));
  const gruposParaCadastro = (grupos ?? []).filter((g) => g.ativo && (ehAdmin || coordeno.has(g.id)));

  return (
    <div className="px-5 pt-6">
      <h1 className="px-2 text-xl font-semibold">{ehAdmin ? "Pessoas e grupos" : "Pessoas do grupo"}</h1>

      {ehAdmin ? (
        <nav aria-label="Pessoas ou grupos" className="mt-4 flex gap-2">
          <Link href="/equipe?aba=pessoa" aria-current={aba === "pessoa" ? "page" : undefined} className={`${ABA} ${aba === "pessoa" ? "border-roxo bg-roxo" : "border-linha-forte"}`}>
            PESSOA
          </Link>
          <Link href="/equipe?aba=grupo" aria-current={aba === "grupo" ? "page" : undefined} className={`${ABA} ${aba === "grupo" ? "border-roxo bg-roxo" : "border-linha-forte"}`}>
            GRUPO
          </Link>
        </nav>
      ) : null}

      {excluido ? (
        <p role="status" className="mt-4 rounded-xl bg-roxo/30 p-3 text-sm ring-1 ring-roxo">
          Pessoa excluída.
        </p>
      ) : null}

      {aba === "pessoa" ? (
        <>
          <section className="mt-5 rounded-2xl bg-superficie p-5 ring-1 ring-borda">
            <h2 className="font-semibold">Cadastrar pessoa</h2>
            <p className="mt-1 mb-4 text-xs text-mutado">A pessoa recebe uma senha temporária e cria a própria no primeiro acesso.</p>
            <NovaPessoa grupos={gruposParaCadastro.map(({ id, nome }) => ({ id, nome }))} ehAdmin={ehAdmin} />
          </section>

          <h2 className="mt-8 px-2 font-corpo text-[17px] font-semibold">
            {pessoas.length === 1 ? "1 pessoa" : `${pessoas.length} pessoas`}
          </h2>
          <ul className="mt-2 flex flex-col">
            {pessoas.map((p) => {
              const vinculos = membrosDe(p.id);
              const resumo = [
                p.eh_admin ? "Admin" : null,
                ...vinculos.map((m) => `${m.papel === "coordenador" ? "Coord." : "Emb."} ${nomeGrupo.get(m.grupo_id) ?? ""}`),
              ]
                .filter(Boolean)
                .join(" · ");
              const eu = p.id === sessao.usuario;
              const podeSenha =
                !eu && (ehAdmin || (!p.eh_admin && vinculos.some((m) => m.papel === "embaixador" && coordeno.has(m.grupo_id))));
              const nome = p.nome || "Sem nome";
              return (
                <li key={p.id} className={`border-b border-linha px-2 py-3 ${p.ativo ? "" : "opacity-60"}`}>
                  <div className="flex items-center gap-3">
                    {ehAdmin ? (
                      <Link href={`/equipe/pessoa/${p.id}`} className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate font-medium">{nome}</span>
                          <span className="truncate text-xs text-mutado">{resumo || "Sem grupo"}</span>
                          <span className="truncate text-[11px] text-apagado">
                            {p.primeiro_acesso_em ? `1º acesso: ${formatarDataHora(p.primeiro_acesso_em)}` : "Ainda não entrou no app"}
                          </span>
                        </span>
                        <IconeSeta className="size-4 shrink-0 text-apagado" />
                      </Link>
                    ) : (
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-medium">{nome}</span>
                        <span className="truncate text-xs text-mutado">{resumo}</span>
                      </span>
                    )}
                    {ehAdmin && !eu ? (
                      p.primeiro_acesso_em ? (
                        <Interruptor acao={alternarAtivoPessoa} id={p.id} ativo={p.ativo} rotulo={nome} />
                      ) : (
                        <Aguardando />
                      )
                    ) : null}
                  </div>
                  {podeSenha && p.ativo ? <NovaSenha usuario={p.id} nome={nome} /> : null}
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <>
          <section className="mt-5 rounded-2xl bg-superficie p-5 ring-1 ring-borda">
            <h2 className="mb-4 font-semibold">Novo grupo</h2>
            <NovoGrupo />
          </section>

          <ul className="mt-6 flex flex-col">
            {(grupos ?? []).map((g) => {
              const n = (membros ?? []).filter((m) => m.grupo_id === g.id).length;
              return (
                <li key={g.id} className={`flex items-center gap-3 border-b border-linha px-2 py-3 ${g.ativo ? "" : "opacity-60"}`}>
                  <Link href={`/equipe/grupo/${g.id}`} className="flex min-w-0 flex-1 items-center gap-2">
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-medium">{g.nome}</span>
                      <span className="text-xs text-mutado">
                        {[g.cidade, n === 1 ? "1 pessoa" : `${n} pessoas`].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <IconeSeta className="size-4 shrink-0 text-apagado" />
                  </Link>
                  <Interruptor acao={alternarAtivoGrupo} id={g.id} ativo={g.ativo} rotulo={g.nome} />
                </li>
              );
            })}
            {grupos?.length ? null : <li className="px-2 py-3 text-sm text-mutado">Nenhum grupo ainda.</li>}
          </ul>

          {grupos?.some((g) => g.ativo) ? (
            <MatrizHelices
              grupos={(grupos ?? [])
                .filter((g) => g.ativo)
                .map((g) => ({
                  id: g.id,
                  nome: g.nome,
                  helices: (membros ?? [])
                    .filter((m) => m.grupo_id === g.id)
                    .map((m) => (perfis ?? []).find((p) => p.id === m.usuario_id))
                    .filter((p) => p?.ativo)
                    .map((p) => p!.helice),
                }))}
            />
          ) : null}
        </>
      )}
    </div>
  );
}

/** No lugar de Ativo/Inativo enquanto a pessoa ainda não entrou no app. */
function Aguardando() {
  return (
    <span className="rounded-full border border-linha-forte px-2.5 py-1 text-[11px] font-semibold text-suave" title="Ainda não fez o primeiro acesso">
      Aguardando
    </span>
  );
}
