import type { Metadata } from "next";

import { COR_SITUACAO, dataSugestao, NOME_SITUACAO, type Situacao } from "@/lib/sugestoes";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { enviarSugestao } from "./actions";

export const metadata: Metadata = { title: "Enviar sugestão" };

/** Qualquer pessoa envia ideias de melhoria do app. Só a coordenação (Admin) lê todas. */
export default async function Sugestoes({ searchParams }: PageProps<"/sugestoes">) {
  const { enviada, erro } = await searchParams;
  const supabase = await criarClienteSupabase();
  const { data } = await supabase.from("sugestoes").select("id, texto, situacao, criado_em").order("criado_em", { ascending: false });
  const minhas = (data ?? []) as { id: string; texto: string; situacao: Situacao; criado_em: string }[];

  return (
    <div className="px-5 pt-6">
      <h1 className="text-xl font-semibold">Enviar sugestão</h1>
      <p className="pt-1 text-sm text-mutado">
        Viu algo que pode melhorar no app? Conte aqui. A coordenação do programa lê todas as sugestões.
      </p>

      {enviada ? (
        <p role="status" className="mt-4 rounded-xl bg-[#A2C43A] px-4 py-3 text-sm font-medium text-[#0a0a0a]">
          Sugestão enviada. Obrigado por ajudar a melhorar o app!
        </p>
      ) : null}
      {erro ? (
        <p role="alert" className="mt-4 rounded-lg bg-erro/15 px-3 py-2 text-sm text-erro">
          {erro === "texto" ? "Escreva sua sugestão (de 3 a 2000 caracteres)." : "Não foi possível enviar agora. Tente de novo."}
        </p>
      ) : null}

      <form action={enviarSugestao} className="mt-5 flex flex-col gap-3">
        <textarea
          name="texto"
          required
          minLength={3}
          maxLength={2000}
          rows={5}
          aria-label="Sua sugestão"
          placeholder="Ex.: seria bom poder filtrar a agenda por cidade."
          className="resize-none rounded-xl border border-borda bg-superficie px-3.5 py-3 text-[15px] text-texto outline-none placeholder:text-mutado focus:border-roxo-claro"
        />
        <button type="submit" className="h-12 rounded-2xl bg-roxo text-[15px] font-semibold text-white">
          Enviar sugestão
        </button>
      </form>

      {minhas.length ? (
        <section aria-labelledby="minhas" className="mt-8">
          <h2 id="minhas" className="rotulo text-rotulo">
            Suas sugestões
          </h2>
          <ul className="mt-3 flex flex-col gap-2.5">
            {minhas.map((s) => (
              <li key={s.id} className="rounded-xl border border-borda bg-superficie p-3.5">
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-mutado">
                  <span>{dataSugestao(s.criado_em)}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${COR_SITUACAO[s.situacao]}`}>
                    {NOME_SITUACAO[s.situacao]}
                  </span>
                </div>
                <p className="text-sm whitespace-pre-line">{s.texto}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
