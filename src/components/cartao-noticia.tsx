import Link from "next/link";

import { formatarData, type Noticia } from "@/lib/noticias";

/** Card roxo do canvas. Com capa, a foto ocupa o card e o texto fica sobre um degradê. */
export function CartaoNoticia({ noticia }: { noticia: Pick<Noticia, "id" | "titulo" | "capa_url" | "criado_em"> }) {
  return (
    <Link
      href={`/noticias/${noticia.id}`}
      style={noticia.capa_url ? { backgroundImage: `linear-gradient(to top, rgba(0,0,0,.75), rgba(0,0,0,0) 65%), url(${noticia.capa_url})` } : undefined}
      className="flex aspect-[5/2] min-h-[142px] w-full flex-col justify-end gap-1.5 rounded-[14px] bg-roxo bg-cover bg-center px-4 py-4"
    >
      <span className="rotulo text-[#e6cdf3]">AMVE · {formatarData(noticia.criado_em)}</span>
      <span className="font-titulo text-[15px] leading-tight font-semibold text-white">{noticia.titulo}</span>
    </Link>
  );
}
