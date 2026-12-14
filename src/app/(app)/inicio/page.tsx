import type { Metadata } from "next";

import { sair } from "@/app/entrar/actions";
import { criarClienteSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Início" };

type Membro = { papel: string; grupos: { nome: string } | null };

// Casca provisória: confirma login, perfil e grupos. O layout do canvas entra no próximo passo.
export default async function Inicio() {
  const supabase = await criarClienteSupabase();
  const { data: claims } = await supabase.auth.getClaims();
  const usuario = claims?.claims?.sub;

  const [{ data: perfil }, { data: membros }] = await Promise.all([
    supabase.from("perfis").select("nome, eh_admin").eq("id", usuario ?? "").maybeSingle(),
    supabase.from("membros_grupo").select("papel, grupos(nome)").eq("usuario_id", usuario ?? "").returns<Membro[]>(),
  ]);

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-6 py-10">
      <h1 className="text-2xl font-extrabold">Olá, {perfil?.nome || "embaixador"}</h1>
      {perfil?.eh_admin ? <p className="mt-1 text-sm text-roxo-claro">Admin</p> : null}
      <h2 className="mt-8 text-sm font-bold text-mutado uppercase">Meus grupos</h2>
      <ul className="mt-3 flex flex-col gap-2">
        {(membros ?? []).map((m) => (
          <li key={m.grupos?.nome} className="rounded-xl bg-superficie px-4 py-3 ring-1 ring-borda">
            {m.grupos?.nome} <span className="text-sm text-mutado">· {m.papel}</span>
          </li>
        ))}
        {membros?.length ? null : <li className="text-sm text-mutado">Você ainda não está em nenhum grupo.</li>}
      </ul>
      <form action={sair} className="mt-10">
        <button type="submit" className="text-sm font-semibold text-mutado underline">
          Sair
        </button>
      </form>
    </main>
  );
}
