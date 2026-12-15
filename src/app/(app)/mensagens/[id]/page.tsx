import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { carregarSessao } from "@/lib/sessao";
import { type ConversaResumo, diaMensagem, horaMensagem } from "@/lib/mensagens";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { AoVivo } from "./ao-vivo";
import { Escrever } from "./escrever";

export const metadata: Metadata = { title: "Conversa" };

type Mensagem = { id: string; autor_id: string | null; texto: string; criado_em: string };

/** Uma conversa. Abrir zera as não lidas dela (e a bolinha do cabeçalho). */
export default async function Conversa({ params }: PageProps<"/mensagens/[id]">) {
  const { id } = await params;
  const sessao = await carregarSessao();
  if (!sessao) return null;

  const supabase = await criarClienteSupabase();
  const { data: conversa } = await supabase
    .from("minhas_conversas")
    .select("id, tipo, titulo, outro_id, foto_url, ultima_texto, ultima_em, nao_lidas")
    .eq("id", id)
    .maybeSingle<ConversaResumo>();
  if (!conversa) notFound();

  const [{ data }] = await Promise.all([
    supabase.from("mensagens").select("id, autor_id, texto, criado_em").eq("conversa_id", id).order("criado_em", { ascending: false }).limit(200).returns<Mensagem[]>(),
    conversa.nao_lidas ? supabase.rpc("marcar_lida", { conversa: id }) : null,
  ]);
  const mensagens = (data ?? []).reverse();

  // Nome de quem escreveu, só nas conversas de grupo.
  const nomes = new Map<string, string>();
  if (conversa.tipo === "grupo") {
    const autores = [...new Set(mensagens.map((m) => m.autor_id).filter((a): a is string => Boolean(a)))];
    if (autores.length) {
      const { data: perfis } = await supabase.from("perfis").select("id, nome").in("id", autores);
      for (const p of perfis ?? []) nomes.set(p.id, p.nome);
    }
  }

  const titulo = conversa.tipo === "grupo" ? `Grupo ${conversa.titulo}` : conversa.titulo || "Sem nome";

  return (
    <div className="px-4 pt-4 pb-20">
      <div className="flex items-center gap-3 px-2">
        <Link href="/mensagens" aria-label="Voltar para Mensagens" className="text-2xl leading-none text-mutado">
          ‹
        </Link>
        <h1 className="truncate text-lg font-semibold">{titulo}</h1>
      </div>

      <ol className="mt-4 flex flex-col gap-1.5">
        {mensagens.map((m, i) => {
          const minha = m.autor_id === sessao.usuario;
          const anterior = mensagens[i - 1];
          const novoDia = !anterior || diaMensagem(anterior.criado_em) !== diaMensagem(m.criado_em);
          const mostraNome = conversa.tipo === "grupo" && !minha && (novoDia || anterior.autor_id !== m.autor_id);
          return (
            <li key={m.id} className="flex flex-col">
              {novoDia ? <p className="my-2 text-center text-xs text-mutado first-letter:uppercase">{diaMensagem(m.criado_em)}</p> : null}
              <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 ${minha ? "self-end rounded-br-md bg-roxo" : "self-start rounded-bl-md bg-superficie ring-1 ring-borda"}`}>
                {mostraNome ? <p className="text-xs font-semibold text-roxo-claro">{(m.autor_id && nomes.get(m.autor_id)) || "Ex-participante"}</p> : null}
                <p className="text-[15px] break-words whitespace-pre-line">{m.texto}</p>
                <p className={`mt-0.5 text-right text-[11px] ${minha ? "text-white/70" : "text-mutado"}`}>{horaMensagem(m.criado_em)}</p>
              </div>
            </li>
          );
        })}
        {mensagens.length ? null : <li className="mt-8 text-center text-sm text-mutado">Nenhuma mensagem ainda. Diga oi.</li>}
      </ol>
      <AoVivo conversa={id} total={mensagens.length} />
      <Escrever conversa={id} />
    </div>
  );
}
