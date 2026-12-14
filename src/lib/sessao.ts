import { cache } from "react";

import { criarClienteSupabase } from "@/lib/supabase/server";

export type MeuGrupo = { id: string; nome: string; papel: "coordenador" | "embaixador" };

type Linha = { papel: MeuGrupo["papel"]; grupos: { id: string; nome: string; ativo: boolean } | null };

/**
 * Quem está logado, com perfil e grupos. Usa `cache` para que layout e página
 * façam uma consulta só por requisição. Quem filtra o que cada um vê é o RLS.
 */
export const carregarSessao = cache(async () => {
  const supabase = await criarClienteSupabase();
  const { data: claims } = await supabase.auth.getClaims();
  const usuario = claims?.claims?.sub;
  if (!usuario) return null;

  const [{ data: perfil }, { data: linhas }] = await Promise.all([
    supabase.from("perfis").select("nome, foto_url, eh_admin, senha_temporaria, ativo").eq("id", usuario).maybeSingle(),
    supabase.from("membros_grupo").select("papel, grupos(id, nome, ativo)").eq("usuario_id", usuario).returns<Linha[]>(),
  ]);

  const grupos: MeuGrupo[] = (linhas ?? [])
    // Grupo inativo some das telas da pessoa.
    .filter((l) => l.grupos?.ativo)
    .map((l) => ({ id: l.grupos!.id, nome: l.grupos!.nome, papel: l.papel }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  const ehAdmin = Boolean(perfil?.eh_admin);
  return {
    usuario,
    nome: perfil?.nome?.trim() || "Embaixador",
    foto: perfil?.foto_url ?? null,
    ehAdmin,
    senhaTemporaria: Boolean(perfil?.senha_temporaria),
    ativo: perfil?.ativo !== false,
    grupos,
    veEquipe: ehAdmin || grupos.some((g) => g.papel === "coordenador"),
  };
});

/** Iniciais para o avatar enquanto não há foto. */
export function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  const primeira = partes[0]?.[0] ?? "";
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : "";
  return (primeira + ultima).toUpperCase();
}
