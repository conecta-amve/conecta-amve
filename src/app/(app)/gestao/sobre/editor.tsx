"use client";

import { useRef, useState } from "react";

import { TextoFormatado } from "@/components/texto-formatado";

type Acao = { rotulo: string; titulo: string; antes: string; depois?: string; linha?: boolean; exemplo: string };

const ACOES: Acao[] = [
  { rotulo: "B", titulo: "Negrito", antes: "**", depois: "**", exemplo: "texto" },
  { rotulo: "I", titulo: "Itálico", antes: "*", depois: "*", exemplo: "texto" },
  { rotulo: "H", titulo: "Título", antes: "## ", linha: true, exemplo: "Título" },
  { rotulo: "•", titulo: "Lista", antes: "- ", linha: true, exemplo: "item" },
  { rotulo: "1.", titulo: "Lista numerada", antes: "1. ", linha: true, exemplo: "item" },
  { rotulo: "Link", titulo: "Link", antes: "[", depois: "](https://)", exemplo: "texto do link" },
];

/** Editor do "Sobre o app": botões de formatação que marcam o texto e prévia de como vai aparecer. */
export function EditorSobre({ inicial }: { inicial: string }) {
  const [texto, setTexto] = useState(inicial);
  const [previa, setPrevia] = useState(false);
  const campo = useRef<HTMLTextAreaElement>(null);

  function aplicar(a: Acao) {
    const el = campo.current;
    if (!el) return;
    const fim = el.selectionEnd;
    let ini = el.selectionStart;
    if (a.linha) ini = texto.lastIndexOf("\n", ini - 1) + 1;
    const escolhido = texto.slice(ini, fim) || a.exemplo;
    const novo = texto.slice(0, ini) + a.antes + escolhido + (a.depois ?? "") + texto.slice(fim);
    setTexto(novo);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(ini + a.antes.length, ini + a.antes.length + escolhido.length);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {ACOES.map((a) => (
          <button
            key={a.titulo}
            type="button"
            title={a.titulo}
            aria-label={a.titulo}
            onClick={() => aplicar(a)}
            disabled={previa}
            className={`h-9 min-w-9 rounded-lg border border-borda px-2.5 text-sm font-semibold disabled:opacity-40 ${a.rotulo === "I" ? "italic" : ""}`}
          >
            {a.rotulo}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setPrevia(!previa)}
          className={`ml-auto h-9 rounded-lg px-3 text-xs font-semibold ${previa ? "bg-roxo text-white" : "border border-borda"}`}
        >
          {previa ? "Editar" : "Ver prévia"}
        </button>
      </div>

      <textarea
        ref={campo}
        name="texto"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        maxLength={20000}
        rows={16}
        aria-label="Texto do Sobre o app"
        className={`${previa ? "hidden" : ""} rounded-xl border border-borda bg-superficie px-3.5 py-3 font-mono text-sm text-texto outline-none focus:border-roxo-claro`}
      />
      {previa ? (
        <div className="min-h-40 rounded-xl border border-borda bg-superficie p-4">
          <TextoFormatado texto={texto} />
        </div>
      ) : null}
    </div>
  );
}
