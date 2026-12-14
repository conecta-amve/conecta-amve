import { BotoesPresenca } from "@/components/botoes-presenca";
import { IconeAgenda, IconeLocal } from "@/components/icones";
import { formatarDia, formatarHora, NOME_TIPO, temConfirmacao, type ItemAgenda } from "@/lib/eventos";

/** Evento como no "Próximo evento" do canvas: tipo, título, data, hora, local e confirmação. */
export function CartaoEvento({ evento, mostrarDia = true }: { evento: ItemAgenda; mostrarDia?: boolean }) {
  return (
    <article className="flex flex-col gap-1">
      <span className="text-xs text-[#BDBDBD]">
        {NOME_TIPO[evento.tipo]}
        {evento.alcance === "pessoal" ? " · só você" : evento.alcance === "publico" ? " · aberto" : ""}
      </span>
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
      {temConfirmacao(evento) ? <BotoesPresenca evento={evento.id} atual={evento.minha_resposta} /> : null}
    </article>
  );
}
