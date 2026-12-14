import Link from "next/link";

import { BotoesPresenca } from "@/components/botoes-presenca";
import { IconeAgenda, IconeLocal } from "@/components/icones";
import { formatarDia, formatarHora, NOME_CATEGORIA, NOME_TIPO, temConfirmacao, type ItemAgenda } from "@/lib/eventos";

/** Evento como no "Próximo evento" do canvas: tipo, título, data, hora, local e confirmação. */
export function CartaoEvento({ evento, mostrarDia = true, confirmar = true }: { evento: ItemAgenda; mostrarDia?: boolean; confirmar?: boolean }) {
  return (
    <article className="flex min-w-0 flex-col gap-1">
      {evento.imagem_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- imagem do Storage, já reduzida no envio.
        <img src={evento.imagem_url} alt="" loading="lazy" className="mb-2 aspect-video w-full rounded-2xl bg-superficie object-cover" />
      ) : null}
      <div className="flex items-center gap-2">
        <span className="flex-1 text-xs text-[#BDBDBD]">
          {NOME_TIPO[evento.tipo]}
          {evento.alcance === "pessoal" ? " · só você" : evento.alcance === "publico" ? " · aberto" : ""}
          {evento.categorias?.map((c) => ` · ${NOME_CATEGORIA[c]}`).join("")}
        </span>
        {evento.posso_editar ? (
          <Link href={`/agenda/${evento.id}/editar`} className="text-xs font-semibold text-roxo-claro underline">
            Editar
          </Link>
        ) : null}
      </div>
      <h3 className="font-corpo text-[19px] font-medium">{evento.titulo}</h3>
      <p className="flex items-center gap-2 text-[17px]">
        <IconeAgenda className="size-6 shrink-0" />
        {mostrarDia ? <span className="w-16">{formatarDia(evento.inicio)}</span> : null}
        <span>{formatarHora(evento.inicio)}</span>
      </p>
      {evento.local ? (
        <p className="flex items-center gap-2 text-[17px]">
          <IconeLocal className="size-6 shrink-0" />
          {evento.local}
        </p>
      ) : null}
      {evento.link_online ? (
        <a href={evento.link_online} target="_blank" rel="noreferrer" className="text-sm font-semibold text-roxo-claro underline">
          Entrar pelo link
        </a>
      ) : null}
      {evento.descricao ? <p className="mt-1 text-sm whitespace-pre-line text-mutado">{evento.descricao}</p> : null}
      {confirmar && temConfirmacao(evento) ? <BotoesPresenca evento={evento.id} atual={evento.minha_resposta} /> : null}
    </article>
  );
}
