import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { abrirConversa } from "@/app/(app)/mensagens/actions";
import { Avatar } from "@/components/avatar";
import { IconeVoltar } from "@/components/icones";
import { type GrupoDaPessoa, NOME_HELICE } from "@/lib/embaixadores";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Embaixador" };

type Perfil = {
  id: string;
  nome: string;
  foto_url: string | null;
  instituicao: string | null;
  helice: string | null;
  cidade: string | null;
  instagram: string | null;
  linkedin: string | null;
  ativo: boolean;
  membros_grupo: GrupoDaPessoa[];
};

/**
 * Perfil completo. E-mail e telefone só aparecem para quem divide grupo com a pessoa
 * e para o Admin: a RLS de perfis_contato decide, a tela só mostra o que vier.
 */
export default async function Embaixador({ params }: PageProps<"/embaixadores/[id]">) {
  const { id } = await params;
  const sessao = await carregarSessao();
  const supabase = await criarClienteSupabase();
  const [{ data: p }, { data: contato }] = await Promise.all([
    supabase
      .from("perfis")
      .select("id, nome, foto_url, instituicao, helice, cidade, instagram, linkedin, ativo, membros_grupo(papel, grupos(id, nome, ativo))")
      .eq("id", id)
      .maybeSingle<Perfil>(),
    supabase.from("perfis_contato").select("email, telefone").eq("usuario_id", id).maybeSingle(),
  ]);
  if (!p || !p.ativo) notFound();

  const grupos = p.membros_grupo.filter((m) => m.grupos?.ativo);
  const souEu = sessao?.usuario === p.id;
  const linhas: [string, string | null | undefined][] = [
    ["Instituição", p.instituicao],
    ["Hélice", p.helice ? NOME_HELICE[p.helice] : null],
    ["Cidade", p.cidade],
    ["E-mail", contato?.email],
    ["Telefone", contato?.telefone],
  ];

  return (
    <div className="px-5 pt-4 pb-6">
      <Link href="/embaixadores" className="-ml-1 flex h-11 items-center gap-1 text-sm text-mutado">
        <IconeVoltar className="size-5" /> Embaixadores
      </Link>

      <div className="mt-2 flex flex-col items-center gap-2 text-center">
        <Avatar nome={p.nome} foto={p.foto_url} tamanho="g" />
        <h1 className="mt-1 text-xl font-semibold">{p.nome}</h1>
        <div className="flex flex-wrap justify-center gap-1.5">
          {grupos.map((m) => (
            <span key={m.grupos!.id} className="rounded-full bg-linha px-2.5 py-1 text-xs font-semibold text-roxo-claro">
              {m.grupos!.nome} · {m.papel === "coordenador" ? "Coordenador" : "Embaixador"}
            </span>
          ))}
        </div>
      </div>

      <dl className="mt-6 flex flex-col divide-y divide-borda rounded-2xl bg-superficie px-4 ring-1 ring-borda">
        {linhas
          .filter(([, valor]) => valor)
          .map(([rotulo, valor]) => (
            <div key={rotulo} className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm text-mutado">{rotulo}</dt>
              <dd className="min-w-0 text-right text-[15px] break-words">
                {rotulo === "E-mail" ? (
                  <a href={`mailto:${valor}`} className="underline">
                    {valor}
                  </a>
                ) : rotulo === "Telefone" ? (
                  <a href={`tel:${String(valor).replace(/[^\d+]/g, "")}`} className="underline">
                    {valor}
                  </a>
                ) : (
                  valor
                )}
              </dd>
            </div>
          ))}
      </dl>

      {p.instagram || p.linkedin ? (
        <div className="mt-4 flex gap-2">
          {p.instagram ? (
            <a href={p.instagram} target="_blank" rel="noreferrer" className="flex h-11 flex-1 items-center justify-center rounded-xl ring-1 ring-roxo-claro text-sm font-semibold text-roxo-claro">
              Instagram
            </a>
          ) : null}
          {p.linkedin ? (
            <a href={p.linkedin} target="_blank" rel="noreferrer" className="flex h-11 flex-1 items-center justify-center rounded-xl ring-1 ring-roxo-claro text-sm font-semibold text-roxo-claro">
              LinkedIn
            </a>
          ) : null}
        </div>
      ) : null}

      {souEu ? (
        <Link href="/perfil/dados" className="mt-4 flex h-12 items-center justify-center rounded-xl bg-roxo text-sm font-semibold">
          Editar meus dados
        </Link>
      ) : (
        <form action={abrirConversa} className="mt-4">
          <input type="hidden" name="pessoa" value={p.id} />
          <button type="submit" className="h-12 w-full rounded-xl bg-roxo text-sm font-semibold">
            Mandar mensagem
          </button>
        </form>
      )}
    </div>
  );
}
