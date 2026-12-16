import type { ReactNode } from "react";

/**
 * Mostra texto com marcações simples, sem HTML (nada do texto vira código na página):
 * ## Título, ### Subtítulo, - item de lista, 1. item numerado, **negrito**, *itálico*, [texto](https://link).
 */
export function TextoFormatado({ texto }: { texto: string }) {
  const blocos: ReactNode[] = [];
  let lista: { numerada: boolean; itens: string[] } | null = null;
  let paragrafo: string[] = [];

  const fecharParagrafo = () => {
    if (paragrafo.length)
      blocos.push(
        <p key={blocos.length} className="texto-longo">
          {emLinha(paragrafo.join(" "))}
        </p>,
      );
    paragrafo = [];
  };
  const fecharLista = () => {
    if (!lista) return;
    const Tag = lista.numerada ? "ol" : "ul";
    blocos.push(
      <Tag key={blocos.length} className={`flex flex-col gap-1 pl-5 ${lista.numerada ? "list-decimal" : "list-disc"}`}>
        {lista.itens.map((item, i) => (
          <li key={i}>{emLinha(item)}</li>
        ))}
      </Tag>,
    );
    lista = null;
  };

  for (const bruta of texto.replace(/\r/g, "").split("\n")) {
    const linha = bruta.trim();
    const titulo = /^(#{2,3})\s+(.*)$/.exec(linha);
    const item = /^[-*]\s+(.*)$/.exec(linha);
    const numerado = /^\d+[.)]\s+(.*)$/.exec(linha);
    if (!linha) {
      fecharParagrafo();
      fecharLista();
    } else if (titulo) {
      fecharParagrafo();
      fecharLista();
      blocos.push(
        titulo[1] === "##" ? (
          <h2 key={blocos.length} className="pt-2 font-titulo text-lg font-semibold text-texto">
            {emLinha(titulo[2])}
          </h2>
        ) : (
          <h3 key={blocos.length} className="pt-1 font-titulo text-base font-semibold text-texto">
            {emLinha(titulo[2])}
          </h3>
        ),
      );
    } else if (item || numerado) {
      fecharParagrafo();
      const numerada = Boolean(numerado);
      if (lista && lista.numerada !== numerada) fecharLista();
      if (!lista) lista = { numerada, itens: [] };
      lista.itens.push((item ?? numerado)![1]);
    } else {
      fecharLista();
      paragrafo.push(linha);
    }
  }
  fecharParagrafo();
  fecharLista();

  return <div className="flex flex-col gap-3 text-[15px] leading-relaxed text-suave">{blocos}</div>;
}

/** Negrito, itálico e links dentro de uma linha. Só aceita link http(s) ou mailto. */
function emLinha(texto: string): ReactNode[] {
  const partes: ReactNode[] = [];
  const padrao = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/g;
  let ultimo = 0;
  for (const m of texto.matchAll(padrao)) {
    if (m.index! > ultimo) partes.push(texto.slice(ultimo, m.index));
    const k = partes.length;
    if (m[1] !== undefined)
      partes.push(
        <strong key={k} className="font-semibold text-texto">
          {m[1]}
        </strong>,
      );
    else if (m[2] !== undefined) partes.push(<em key={k}>{m[2]}</em>);
    else
      partes.push(
        <a key={k} href={m[4]} target="_blank" rel="noopener noreferrer" className="text-roxo-claro underline">
          {m[3]}
        </a>,
      );
    ultimo = m.index! + m[0].length;
  }
  if (ultimo < texto.length) partes.push(texto.slice(ultimo));
  return partes;
}
