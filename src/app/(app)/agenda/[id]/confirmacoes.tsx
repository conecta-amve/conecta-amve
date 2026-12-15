import Link from "next/link";

import { Avatar } from "@/components/avatar";
import { RESPOSTAS, type Resposta } from "@/lib/eventos";
import { cobrarResposta, registrarCheckin } from "../actions";

export type Confirmacao = {
  usuario_id: string;
  nome: string;
  foto_url: string | null;
  resposta: Resposta | null;
  respondido_em: string | null;
  checkin: "presente" | "ausente" | "justificado" | null;
  posso_checkin: boolean;
};

const SITUACOES = [
  { valor: "presente", rotulo: "Presente" },
  { valor: "ausente", rotulo: "Ausente" },
  { valor: "justificado", rotulo: "Justificou" },
] as const;

/** Painel de quem organiza: quem vai, quem não respondeu, cobrar e check-in no dia. */
export function PainelConfirmacoes({
  evento,
  lista,
  aba,
  podeCobrar,
  cobrados,
}: {
  evento: string;
  lista: Confirmacao[];
  aba: "confirmacoes" | "checkin";
  podeCobrar: boolean;
  cobrados?: string;
}) {
  const comCheckin = lista.filter((l) => l.posso_checkin);
  const semResposta = lista.filter((l) => !l.resposta);
  const grupos = [
    ...RESPOSTAS.map((r) => ({
      titulo: r.rotulo,
      pessoas: lista.filter((l) => l.resposta === r.valor),
    })),
    { titulo: "Sem resposta", pessoas: semResposta },
  ];

  return (
    <section aria-label="Confirmações" className="mt-8 border-t border-borda pt-5">
      <nav className="flex gap-2">
        <Aba href={`/agenda/${evento}?aba=confirmacoes`} ativa={aba === "confirmacoes"}>
          Confirmações
        </Aba>
        {comCheckin.length ? (
          <Aba href={`/agenda/${evento}?aba=checkin`} ativa={aba === "checkin"}>
            Check-in do dia
          </Aba>
        ) : null}
      </nav>

      {aba === "confirmacoes" ? (
        <>
          <ul className="mt-4 grid grid-cols-4 gap-2 text-center">
            {grupos.map((g) => (
              <li key={g.titulo} className="rounded-xl bg-superficie py-2">
                <span className="block text-xl font-semibold">{g.pessoas.length}</span>
                <span className="text-[11px] text-mutado">{g.titulo}</span>
              </li>
            ))}
          </ul>

          {podeCobrar && semResposta.length ? (
            <form action={cobrarResposta} className="mt-4">
              <input type="hidden" name="evento" value={evento} />
              <button type="submit" className="h-11 w-full rounded-xl border border-roxo-claro text-sm font-semibold">
                Cobrar resposta de {semResposta.length} {semResposta.length === 1 ? "pessoa" : "pessoas"}
              </button>
            </form>
          ) : null}
          {cobrados ? (
            <p role="status" className="mt-2 text-sm text-mutado">
              {cobrados === "erro"
                ? "Não deu para cobrar agora. Tente de novo."
                : `Aviso enviado para ${cobrados} ${cobrados === "1" ? "pessoa" : "pessoas"}.`}
            </p>
          ) : null}

          {grupos
            .filter((g) => g.pessoas.length)
            .map((g) => (
              <div key={g.titulo} className="mt-5">
                <h3 className="text-sm font-semibold text-roxo-claro">{g.titulo}</h3>
                <ul className="mt-1">
                  {g.pessoas.map((p) => (
                    <li key={p.usuario_id} className="flex items-center gap-3 border-b border-borda py-2">
                      <Avatar nome={p.nome} foto={p.foto_url} tamanho="p" />
                      <Link href={`/embaixadores/${p.usuario_id}`} className="min-w-0 flex-1 truncate">
                        {p.nome || "Sem nome"}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
        </>
      ) : (
        <ul className="mt-4">
          {comCheckin.map((p) => (
            <li key={p.usuario_id} className="border-b border-borda py-3">
              <div className="flex items-center gap-3">
                <Avatar nome={p.nome} foto={p.foto_url} tamanho="p" />
                <span className="min-w-0 flex-1 truncate">{p.nome || "Sem nome"}</span>
                <span className="text-xs text-mutado">{RESPOSTAS.find((r) => r.valor === p.resposta)?.rotulo ?? "Sem resposta"}</span>
              </div>
              <form action={registrarCheckin} className="mt-2 flex gap-2">
                <input type="hidden" name="evento" value={evento} />
                <input type="hidden" name="usuario" value={p.usuario_id} />
                <input type="hidden" name="atual" value={p.checkin ?? ""} />
                {SITUACOES.map((s) => (
                  <button
                    key={s.valor}
                    type="submit"
                    name="situacao"
                    value={s.valor}
                    aria-pressed={p.checkin === s.valor}
                    className={`h-10 flex-1 rounded-xl border text-sm font-semibold ${p.checkin === s.valor ? "border-roxo-claro bg-roxo" : "border-linha-forte"}`}
                  >
                    {s.rotulo}
                  </button>
                ))}
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Aba({ href, ativa, children }: { href: string; ativa: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      replace
      scroll={false}
      aria-current={ativa ? "page" : undefined}
      className={`h-10 flex-1 rounded-full border text-center text-sm leading-10 font-semibold ${ativa ? "border-roxo bg-roxo" : "border-linha-forte"}`}
    >
      {children}
    </Link>
  );
}
