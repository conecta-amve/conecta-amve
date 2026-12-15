import Link from "next/link";
import type { ReactNode } from "react";

import { BotoesPresenca } from "@/components/botoes-presenca";
import { corDoEvento, etiquetaDoEvento, varCor } from "@/lib/cores";
import { formatarHora, NOME_TIPO, partesDaData, quandoFalta, temConfirmacao, type ItemAgenda } from "@/lib/eventos";

const RESPOSTA: Record<string, string> = { vou: "você confirmou", talvez: "você marcou talvez", nao_vou: "você não vai" };

/** "8h30 · Lince Tech · você confirmou" */
function linhaDeInfo(e: ItemAgenda) {
  return [formatarHora(e.inicio), e.local, e.alcance === "pessoal" ? "só você" : null, e.minha_resposta ? RESPOSTA[e.minha_resposta] : null]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Evento resumido nas listas: card escuro com faixa na cor do tipo, dia em destaque, etiqueta,
 * título e hora. Com foto, ela aparece no topo. Tocar abre o detalhe (/agenda/[id]).
 * Os botões de presença ficam no card. `destaque` é o card grande do Próximo evento no Início.
 */
export function CartaoEvento({
  evento,
  confirmar = true,
  destaque = false,
  extra,
}: {
  evento: ItemAgenda;
  confirmar?: boolean;
  destaque?: boolean;
  /** Conteúdo a mais dentro do card, antes dos botões (ex.: contagem de respostas na Reunião). */
  extra?: ReactNode;
}) {
  const cor = varCor(corDoEvento(evento));
  const data = partesDaData(evento.inicio);

  return (
    <article
      style={{ borderTopColor: cor }}
      className={`min-w-0 overflow-hidden rounded-[14px] border border-borda bg-superficie ${destaque ? "border-t-4" : "border-t-[3px]"}`}
    >
      <Link href={`/agenda/${evento.id}`} className="block min-w-0">
        {evento.imagem_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- imagem do Storage, já reduzida no envio.
          <img src={evento.imagem_url} alt="" loading="lazy" className="aspect-video w-full bg-elevado object-cover" />
        ) : null}
        <div className={destaque ? "px-[18px] pt-[18px]" : "px-4 pt-3.5"}>
          {destaque ? (
            <div className="mb-2.5 flex items-baseline justify-between gap-2">
              <span className="rotulo" style={{ color: cor }}>
                Próximo evento · {NOME_TIPO[evento.tipo]}
              </span>
              <span className="text-xs text-mutado">{quandoFalta(evento.inicio)}</span>
            </div>
          ) : null}
          <div className="flex items-center gap-3.5">
            <div className={`shrink-0 text-center ${destaque ? "min-w-[62px]" : "min-w-11"}`}>
              <div className={`font-titulo leading-none font-semibold ${destaque ? "text-[32px]" : "text-xl"}`} style={{ color: cor }}>
                {data.dia}
              </div>
              <div className={`mt-1 font-titulo font-semibold tracking-[0.08em] text-texto ${destaque ? "text-xs" : "text-[10px]"}`}>{data.mes}</div>
              <div className={`mt-0.5 font-titulo font-medium tracking-[0.08em] text-mutado ${destaque ? "text-[11px]" : "text-[9px]"}`}>
                {data.semana}
              </div>
            </div>
            <div className="min-w-0 flex-1">
              {destaque ? null : (
                <span className="inline-block rounded-full border px-2.5 py-0.5 font-titulo text-[10px] font-semibold" style={{ borderColor: cor, color: cor }}>
                  {evento.formato ?? etiquetaDoEvento(evento)}
                </span>
              )}
              <h3 className={`font-titulo leading-tight font-medium ${destaque ? "mb-1 text-[15px]" : "mt-1.5 mb-0.5 text-sm"}`}>{evento.titulo}</h3>
              <p className={`text-mutado ${destaque ? "text-[13px]" : "text-xs"}`}>{linhaDeInfo(evento)}</p>
            </div>
            <span aria-hidden="true" className="text-xl text-mutado">
              ›
            </span>
          </div>
        </div>
      </Link>
      <div className={destaque ? "px-[18px] pb-[18px]" : "px-4 pb-3.5"}>
        {extra}
        {confirmar && temConfirmacao(evento) ? <BotoesPresenca evento={evento.id} atual={evento.minha_resposta} /> : null}
      </div>
    </article>
  );
}
