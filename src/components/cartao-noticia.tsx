import Link from "next/link";

import { formatarData, type Noticia } from "@/lib/noticias";

/** Card roxo do canvas. Com capa, a foto ocupa o card e o texto fica sobre um degradê. */
export function CartaoNoticia({ noticia }: { noticia: Pick<Noticia, "id" | "titulo" | "capa_url" | "criado_em"> }) {
  return (
    <Link
      href={`/noticias/${noticia.id}`}
      style={noticia.capa_url ? { backgroundImage: `linear-gradient(to top, rgba(0,0,0,.75), rgba(0,0,0,0) 65%), url(${noticia.capa_url})` } : undefined}
      className="flex aspect-[5/2] min-h-[142px] w-full flex-col justify-end gap-1 rounded-[18px] bg-roxo bg-cover bg-center px-5 py-[18px]"
    >
      <span className="text-xs text-[#E9D6F7]">{formatarData(noticia.criado_em)} · AMVE</span>
      <span className="text-[17px] leading-snug font-semibold">{noticia.titulo}</span>
    </Link>
  );
}
