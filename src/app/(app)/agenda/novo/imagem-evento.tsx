"use client";

import { useRef, useState } from "react";

import { prepararImagem } from "@/lib/imagem";
import { criarClienteNavegador } from "@/lib/supabase/cliente";

/**
 * Imagem do evento (16:9, 1600 x 900). Envia direto do navegador para a pasta da pessoa
 * no bucket "eventos" e passa o caminho para o formulário. Na edição, mostra a atual e
 * deixa trocar ou tirar.
 */
export function ImagemEvento({ usuario, atual }: { usuario: string; atual?: string | null }) {
  const [previa, setPrevia] = useState<string | null>(atual ?? null);
  const [caminho, setCaminho] = useState("");
  const [removida, setRemovida] = useState(false);
  const [estado, setEstado] = useState<{ enviando?: boolean; erro?: string }>({});
  const entrada = useRef<HTMLInputElement>(null);

  async function enviar(arquivo: File | undefined) {
    if (!arquivo) return;
    setEstado({ enviando: true });
    try {
      const blob = await prepararImagem(arquivo, 1600, 900);
      const novo = `${usuario}/evento-${Date.now()}.webp`;
      const { error } = await criarClienteNavegador().storage.from("eventos").upload(novo, blob, { contentType: "image/webp" });
      if (error) throw error;
      setCaminho(novo);
      setRemovida(false);
      setPrevia(URL.createObjectURL(blob));
      setEstado({});
    } catch {
      setEstado({ erro: "Não foi possível enviar a imagem. Tente outra." });
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-semibold text-[#BDBDBD]">Imagem (opcional, 16:9)</span>
      <button
        type="button"
        onClick={() => entrada.current?.click()}
        disabled={estado.enviando}
        style={previa ? { backgroundImage: `url(${previa})` } : undefined}
        className="flex aspect-video w-full items-center justify-center rounded-[18px] border border-dashed border-[#4A4949] bg-superficie bg-cover bg-center text-sm font-semibold text-mutado disabled:opacity-60"
      >
        {estado.enviando ? "Enviando..." : previa ? <span className="rounded-full bg-black/60 px-3 py-1 text-texto">Trocar imagem</span> : "Escolher imagem"}
      </button>
      <input ref={entrada} type="file" accept="image/*" className="sr-only" aria-label="Escolher imagem" onChange={(e) => enviar(e.target.files?.[0])} />
      <input type="hidden" name="imagem" value={caminho} />
      <input type="hidden" name="remover_imagem" value={removida ? "1" : ""} />
      {previa ? (
        <button
          type="button"
          onClick={() => {
            setPrevia(null);
            setCaminho("");
            setRemovida(true);
          }}
          className="w-fit text-xs font-semibold text-mutado underline"
        >
          Tirar imagem
        </button>
      ) : null}
      {estado.erro ? (
        <p role="alert" className="text-sm text-erro">
          {estado.erro}
        </p>
      ) : null}
    </div>
  );
}
