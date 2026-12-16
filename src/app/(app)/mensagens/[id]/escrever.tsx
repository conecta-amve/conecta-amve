"use client";

import { useRef } from "react";

import { enviarMensagem } from "../actions";

/** Caixa de envio, presa acima do menu flutuante. Enter envia; Shift+Enter quebra linha. */
export function Escrever({ conversa }: { conversa: string }) {
  const form = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={form}
      action={async (dados) => {
        form.current?.reset();
        await enviarMensagem(dados);
      }}
      className="fixed inset-x-0 bottom-[calc(5.25rem+var(--base-barra))] z-10 mx-auto flex w-full max-w-[var(--largura-app)] items-end lg:left-64 lg:bottom-0 lg:pb-4 gap-2 bg-fundo/95 px-4 py-2 backdrop-blur-md"
    >
      <input type="hidden" name="conversa" value={conversa} />
      <textarea
        name="texto"
        rows={1}
        required
        maxLength={4000}
        placeholder="Escreva uma mensagem"
        aria-label="Mensagem"
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            form.current?.requestSubmit();
          }
        }}
        className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl bg-superficie px-4 py-2.5 text-base text-texto ring-1 ring-borda outline-none ring-inset placeholder:text-mutado focus:ring-roxo-claro"
      />
      <button type="submit" className="h-11 shrink-0 rounded-full bg-roxo px-4 text-sm font-semibold">
        Enviar
      </button>
    </form>
  );
}
