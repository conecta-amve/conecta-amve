import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { criarClienteSupabase } from "@/lib/supabase/server";
import { NovaPessoa, NovaSenha, NovoGrupo } from "./formularios";

export const metadata: Metadata = { title: "Equipe" };

type Membro = { usuario_id: string; papel: string; perfis: { nome: string; eh_admin: boolean } | null };
type Grupo = { id: string; nome: string; cidade: string | null; membros_grupo: Membro[] };

/** Admin vê todos os grupos; coordenador vê os grupos que coordena. */
export default async function Equipe() {
  const supabase = await criarClienteSupabase();
  const { data: claims } = await supabase.auth.getClaims();
  const eu = claims?.claims?.sub ?? "";

  const [{ data: perfil }, { data: coordeno }, { data: todos }] = await Promise.all([
    supabase.from("perfis").select("eh_admin").eq("id", eu).maybeSingle(),
    supabase.from("membros_grupo").select("grupo_id").eq("usuario_id", eu).eq("papel", "coordenador"),
    supabase
      .from("grupos")
      .select("id, nome, cidade, membros_grupo(usuario_id, papel, perfis(nome, eh_admin))")
      .order("nome")
      .returns<Grupo[]>(),
  ]);

  const ehAdmin = Boolean(perfil?.eh_admin);
  const meus = new Set((coordeno ?? []).map((c) => c.grupo_id));
  if (!ehAdmin && meus.size === 0) redirect("/inicio");
  const grupos = (todos ?? []).filter((g) => ehAdmin || meus.has(g.id));

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-6 py-8">
      <h1 className="text-2xl font-extrabold">Equipe</h1>

      <section className="mt-8 rounded-2xl bg-superficie p-5 ring-1 ring-borda">
        <h2 className="font-bold">Cadastrar pessoa</h2>
        <p className="mt-1 mb-4 text-xs text-mutado">A pessoa recebe uma senha temporária e cria a própria no primeiro acesso.</p>
        {grupos.length || ehAdmin ? (
          <NovaPessoa grupos={grupos.map(({ id, nome }) => ({ id, nome }))} ehAdmin={ehAdmin} />
        ) : null}
      </section>

      {ehAdmin ? (
        <section className="mt-6 rounded-2xl bg-superficie p-5 ring-1 ring-borda">
          <h2 className="mb-4 font-bold">Novo grupo</h2>
          <NovoGrupo />
        </section>
      ) : null}

      {grupos.map((g) => (
        <section key={g.id} className="mt-6">
          <h2 className="font-bold">
            {g.nome} {g.cidade && g.cidade !== g.nome ? <span className="text-sm font-normal text-mutado">· {g.cidade}</span> : null}
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {[...g.membros_grupo]
              .sort((a, b) => (a.papel === b.papel ? (a.perfis?.nome ?? "").localeCompare(b.perfis?.nome ?? "") : a.papel === "coordenador" ? -1 : 1))
              .map((m) => {
                const podeGerar = m.usuario_id !== eu && (ehAdmin || (m.papel === "embaixador" && !m.perfis?.eh_admin));
                return (
                  <li key={m.usuario_id} className="rounded-xl bg-superficie px-4 py-3 ring-1 ring-borda">
                    <div className="flex items-baseline justify-between gap-3">
                      <span>{m.perfis?.nome || "Sem nome"}</span>
                      <span className="text-xs text-mutado">{m.papel}</span>
                    </div>
                    {podeGerar ? <NovaSenha usuario={m.usuario_id} nome={m.perfis?.nome ?? ""} /> : null}
                  </li>
                );
              })}
            {g.membros_grupo.length ? null : <li className="text-sm text-mutado">Ninguém neste grupo ainda.</li>}
          </ul>
        </section>
      ))}
    </main>
  );
}
