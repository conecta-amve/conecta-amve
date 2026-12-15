"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";

import { BOTAO, CAMPO, ROTULO } from "@/components/estilos";
import { prepararImagem } from "@/lib/imagem";
import { criarClienteNavegador } from "@/lib/supabase/cliente";
import { publicarNoticia, type ResultadoNoticia } from "../actions";

type Grupo = { id: string; nome: string };

const CHIP = "flex h-10 cursor-pointer items-center rounded-full border px-4 text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-roxo-claro";

export function FormularioNoticia({ usuario, ehAdmin, grupos }: { usuario: string; ehAdmin: boolean; grupos: Grupo[] }) {
  const [r, acao, enviando] = useActionState<ResultadoNoticia, FormData>(publicarNoticia, {});
  const [alcance, setAlcance] = useState(ehAdmin ? "todos" : "grupos");
  const [escolhidos, setEscolhidos] = useState<string[]>(grupos.length === 1 || !ehAdmin ? grupos.map((g) => g.id).slice(0, 1) : []);
  const [capa, setCapa] = useState<{ caminho: string; previa: string } | null>(null);
  const [estadoCapa, setEstadoCapa] = useState<{ enviando?: boolean; erro?: string }>({});
  const entrada = useRef<HTMLInputElement>(null);

  async function enviarCapa(arquivo: File | undefined) {
    if (!arquivo) return;
    setEstadoCapa({ enviando: true });
    try {
      const blob = await prepararImagem(arquivo, 1600, 640);
      const caminho = `${usuario}/noticia-${Date.now()}.webp`;
      const { error } = await criarClienteNavegador().storage.from("capas").upload(caminho, blob, { contentType: "image/webp" });
      if (error) throw error;
      setCapa({ caminho, previa: URL.createObjectURL(blob) });
      setEstadoCapa({});
    } catch {
      setEstadoCapa({ erro: "Não foi possível enviar a foto. Tente outra imagem." });
    }
  }

  const alternar = (id: string) => setEscolhidos(escolhidos.includes(id) ? escolhidos.filter((x) => x !== id) : [...escolhidos, id]);

  return (
    <form action={acao} className="flex flex-col">
      <div className="flex items-center gap-3 border-b border-borda px-5 py-4">
        <Link href="/noticias" aria-label="Fechar" className="-ml-2 flex size-11 items-center justify-center text-2xl">
          ×
        </Link>
        <h1 className="flex-1 text-xl font-semibold">Nova notícia</h1>
      </div>

      <div className="flex flex-col gap-5 px-5 pt-5">
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold text-suave">Foto (1600 x 640 px, proporção 5:2)</span>
          <button
            type="button"
            onClick={() => entrada.current?.click()}
            disabled={estadoCapa.enviando}
            style={capa ? { backgroundImage: `url(${capa.previa})` } : undefined}
            className="flex aspect-[5/2] w-full items-center justify-center rounded-[18px] bg-roxo bg-cover bg-center text-sm font-semibold disabled:opacity-60"
          >
            {estadoCapa.enviando ? "Enviando..." : capa ? <span className="rounded-full bg-black/50 px-3 py-1">Trocar foto</span> : "Escolher foto"}
          </button>
          <input ref={entrada} type="file" accept="image/*" className="sr-only" aria-label="Escolher foto" onChange={(e) => enviarCapa(e.target.files?.[0])} />
          <input type="hidden" name="capa" value={capa?.caminho ?? ""} />
          <span className="text-xs text-mutado">A foto é recortada no centro para caber no card da home.</span>
          {estadoCapa.erro ? (
            <p role="alert" className="text-sm text-erro">
              {estadoCapa.erro}
            </p>
          ) : null}
        </div>

        <label className={ROTULO}>
          Título
          <input name="titulo" required minLength={2} maxLength={140} className={CAMPO} />
        </label>

        <label className={ROTULO}>
          Texto
          <textarea name="texto" required rows={8} maxLength={10000} className={`${CAMPO} h-auto py-3`} />
        </label>

        {ehAdmin ? (
          <fieldset className="flex flex-col gap-2 rounded-2xl border border-roxo-borda bg-roxo-fundo p-4">
            <legend className="sr-only">Para quem</legend>
            <span className="text-[13px] font-semibold text-roxo-claro">Para quem</span>
            <div className="flex gap-2">
              {[
                ["todos", "Todos"],
                ["grupos", "Grupos"],
              ].map(([valor, rotulo]) => (
                <label key={valor} className={`${CHIP} ${alcance === valor ? "border-roxo-claro bg-roxo" : "border-linha-forte"}`}>
                  <input type="radio" name="alcance" value={valor} checked={alcance === valor} onChange={() => setAlcance(valor)} className="sr-only" />
                  {rotulo}
                </label>
              ))}
            </div>
            {alcance === "grupos" ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {grupos.map((g) => (
                  <label key={g.id} className={`${CHIP} ${escolhidos.includes(g.id) ? "border-roxo-claro bg-roxo" : "border-linha-forte"}`}>
                    <input type="checkbox" name="grupos" value={g.id} checked={escolhidos.includes(g.id)} onChange={() => alternar(g.id)} className="sr-only" />
                    {g.nome}
                  </label>
                ))}
              </div>
            ) : null}
          </fieldset>
        ) : grupos.length > 1 ? (
          <label className={ROTULO}>
            Grupo
            <input type="hidden" name="alcance" value="grupos" />
            <select name="grupos" required className={CAMPO} defaultValue={grupos[0].id}>
              {grupos.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nome}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <>
            <input type="hidden" name="alcance" value="grupos" />
            {grupos[0] ? <input type="hidden" name="grupos" value={grupos[0].id} /> : null}
            <p className="text-sm text-mutado">Vai para o grupo {grupos[0]?.nome}.</p>
          </>
        )}

        {r.erro ? (
          <p role="alert" className="text-sm text-erro">
            {r.erro}
          </p>
        ) : null}
        <button type="submit" disabled={enviando || estadoCapa.enviando} className={`${BOTAO} h-14 text-[17px]`}>
          {enviando ? "Publicando..." : "Publicar"}
        </button>
      </div>
    </form>
  );
}
