import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { FormularioDados } from "./formulario";

export const metadata: Metadata = { title: "Meus dados" };

export default async function MeusDados() {
  const sessao = await carregarSessao();
  if (!sessao) redirect("/entrar");

  const supabase = await criarClienteSupabase();
  const [{ data: perfil }, { data: contato }] = await Promise.all([
    supabase.from("perfis").select("nome, foto_url, instituicao, helice, cidade, instagram, linkedin").eq("id", sessao.usuario).maybeSingle(),
    supabase.from("perfis_contato").select("email, telefone, nascimento").eq("usuario_id", sessao.usuario).maybeSingle(),
  ]);

  return (
    <FormularioDados
      usuario={sessao.usuario}
      dados={{
        nome: perfil?.nome ?? "",
        foto: perfil?.foto_url ?? null,
        email: contato?.email ?? "",
        nascimento: contato?.nascimento ?? "",
        instituicao: perfil?.instituicao ?? "",
        helice: perfil?.helice ?? "",
        cidade: perfil?.cidade ?? "",
        telefone: contato?.telefone ?? "",
        instagram: perfil?.instagram ?? "",
        linkedin: perfil?.linkedin ?? "",
      }}
    />
  );
}
