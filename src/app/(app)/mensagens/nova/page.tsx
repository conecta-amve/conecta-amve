import type { Metadata } from "next";

import { Avatar } from "@/components/avatar";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { abrirConversa } from "../actions";

export const metadata: Metadata = { title: "Nova conversa" };

/** Escolhe a pessoa. Quem divide grupo comigo aparece primeiro. */
export default async function NovaConversa({ searchParams }: PageProps<"/mensagens/nova">) {
  const sessao = await carregarSessao();
  if (!sessao) return null;
  const { erro } = await searchParams;

  const supabase = await criarClienteSupabase();
  const [{ data: pessoas }, { data: colegas }] = await Promise.all([
    supabase.from("perfis").select("id, nome, foto_url").eq("ativo", true).neq("id", sessao.usuario).order("nome"),
    supabase.from("membros_grupo").select("usuario_id").in("grupo_id", sessao.grupos.map((g) => g.id)),
  ]);
  const meus = new Set((colegas ?? []).map((c) => c.usuario_id));
  const lista = (pessoas ?? []).filter((p) => p.nome?.trim());
  const grupos = [
    { titulo: "Dos meus grupos", itens: lista.filter((p) => meus.has(p.id)) },
    { titulo: "Outras pessoas", itens: lista.filter((p) => !meus.has(p.id)) },
  ].filter((g) => g.itens.length);

  return (
    <div className="px-6 pt-6">
      <h1 className="text-xl font-bold">Nova conversa</h1>
      <p className="mt-1 text-sm text-mutado">As conversas dos grupos já estão em Mensagens. Aqui você fala com uma pessoa.</p>
      {erro ? <p className="mt-3 text-sm text-erro">Não foi possível abrir a conversa agora.</p> : null}

      {grupos.map((g) => (
        <section key={g.titulo} className="mt-5">
          <h2 className="text-sm font-semibold text-[#BDBDBD]">{g.titulo}</h2>
          <ul className="mt-1 flex flex-col divide-y divide-borda">
            {g.itens.map((p) => (
              <li key={p.id}>
                <form action={abrirConversa}>
                  <input type="hidden" name="pessoa" value={p.id} />
                  <button type="submit" className="flex w-full items-center gap-3 py-2.5 text-left">
                    <Avatar nome={p.nome} foto={p.foto_url} tamanho="p" />
                    <span className="font-corpo text-[16px] font-semibold">{p.nome}</span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
