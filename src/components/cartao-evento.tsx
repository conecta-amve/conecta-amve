import Link from "next/link";

import { BotoesPresenca } from "@/components/botoes-presenca";
import { formatarDia, formatarHora, NOME_TIPO, temConfirmacao, type ItemAgenda } from "@/lib/eventos";

/**
 * Evento resumido nas listas: foto, tipo, dia e hora, título. Tocar abre o detalhe
 * (/agenda/[id]) com descrição, local, link e edição. Os botões de presença ficam no card.
 */
export function CartaoEvento({ evento, mostrarDia = true, confirmar = true }: { evento: ItemAgenda; mostrarDia?: boolean; confirmar?: boolean }) {
  return (
    <article className="flex min-w-0 flex-col">
      <Link href={`/agenda/${evento.id}`} className="flex min-w-0 flex-col gap-1">
        {evento.imagem_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- imagem do Storage, já reduzida no envio.
          <img src={evento.imagem_url} alt="" loading="lazy" className="mb-2 aspect-video w-full rounded-2xl bg-superficie object-cover" />
        ) : null}
        <span className="text-xs text-[#BDBDBD]">
          {NOME_TIPO[evento.tipo]}
          {" · "}
          {mostrarDia ? `${formatarDia(evento.inicio)} · ` : ""}
          {formatarHora(evento.inicio)}
          {evento.alcance === "pessoal" ? " · só você" : ""}
        </span>
        <span className="flex items-center gap-2">
          <h3 className="flex-1 font-corpo text-[19px] font-medium">{evento.titulo}</h3>
          <span aria-hidden="true" className="text-xl text-mutado">
            ›
          </span>
        </span>
      </Link>
      {confirmar && temConfirmacao(evento) ? <BotoesPresenca evento={evento.id} atual={evento.minha_resposta} /> : null}
    </article>
  );
}
