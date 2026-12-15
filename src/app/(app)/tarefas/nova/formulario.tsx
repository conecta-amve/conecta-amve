"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { BOTAO, CAMPO, ROTULO } from "@/components/estilos";
import { PRIORIDADES } from "@/lib/tarefas";
import { criarTarefa, type ResultadoTarefa } from "../actions";

const CHIP = "flex h-10 flex-1 cursor-pointer items-center justify-center rounded-full border text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-roxo-claro";

export function FormularioTarefa({ pessoas }: { pessoas: { id: string; nome: string }[] }) {
  const [r, acao, enviando] = useActionState<ResultadoTarefa, FormData>(criarTarefa, {});
  const [prioridade, setPrioridade] = useState("media");
  const [paraOutros, setParaOutros] = useState(pessoas.length > 0);
  const [escolhidas, setEscolhidas] = useState<string[]>([]);
  const [busca, setBusca] = useState("");
  const filtradas = pessoas.filter((p) => p.nome.toLowerCase().includes(busca.trim().toLowerCase()));

  return (
    <form action={acao} className="flex flex-col">
      <div className="flex items-center gap-3 border-b border-borda px-5 py-4">
        <Link href="/tarefas" aria-label="Fechar" className="-ml-2 flex size-11 items-center justify-center text-2xl">
          ×
        </Link>
        <h1 className="flex-1 text-xl font-semibold">Nova tarefa</h1>
      </div>

      <div className="flex flex-col gap-5 px-5 pt-5">
        <label className={ROTULO}>
          Tarefa
          <input name="titulo" required minLength={2} maxLength={140} className={CAMPO} />
        </label>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Prioridade</legend>
          <div className="flex gap-2">
            {PRIORIDADES.map(({ valor, rotulo }) => (
              <label key={valor} className={`${CHIP} ${prioridade === valor ? "border-roxo-claro bg-roxo" : "border-linha-forte"}`}>
                <input type="radio" name="prioridade" value={valor} checked={prioridade === valor} onChange={() => setPrioridade(valor)} className="sr-only" />
                {rotulo}
              </label>
            ))}
          </div>
        </fieldset>

        <label className={ROTULO}>
          Data de entrega
          <input name="entrega" type="date" className={CAMPO} />
        </label>

        <label className={ROTULO}>
          Descrição
          <textarea name="descricao" rows={4} maxLength={4000} className={`${CAMPO} h-auto py-3`} />
        </label>

        {pessoas.length ? (
          <fieldset className="flex flex-col gap-2 rounded-2xl border border-roxo-borda bg-roxo-fundo p-4">
            <legend className="sr-only">Para quem</legend>
            <span className="text-[13px] font-semibold text-roxo-claro">Para quem</span>
            <div className="flex gap-2">
              <label className={`${CHIP} ${paraOutros ? "border-roxo-claro bg-roxo" : "border-linha-forte"}`}>
                <input type="radio" name="para" checked={paraOutros} onChange={() => setParaOutros(true)} className="sr-only" />
                Pessoas
              </label>
              <label className={`${CHIP} ${!paraOutros ? "border-roxo-claro bg-roxo" : "border-linha-forte"}`}>
                <input type="radio" name="para" checked={!paraOutros} onChange={() => setParaOutros(false)} className="sr-only" />
                Só eu
              </label>
            </div>
            {paraOutros ? (
              <>
                {pessoas.length > 8 ? (
                  <input
                    type="search"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Buscar pelo nome"
                    aria-label="Buscar pessoa"
                    className={`${CAMPO} mt-1 h-11 bg-fundo`}
                  />
                ) : null}
                <div className="flex max-h-56 flex-col overflow-y-auto">
                  {filtradas.map((p) => (
                    <label key={p.id} className="flex min-h-11 items-center gap-3 border-b border-borda text-[15px]">
                      <input
                        type="checkbox"
                        name="responsaveis"
                        value={p.id}
                        checked={escolhidas.includes(p.id)}
                        onChange={() => setEscolhidas(escolhidas.includes(p.id) ? escolhidas.filter((x) => x !== p.id) : [...escolhidas, p.id])}
                        className="size-5 accent-roxo"
                      />
                      {p.nome}
                    </label>
                  ))}
                </div>
                {escolhidas
                  .filter((id) => !filtradas.some((p) => p.id === id))
                  .map((id) => (
                    <input key={id} type="hidden" name="responsaveis" value={id} />
                  ))}
              </>
            ) : null}
          </fieldset>
        ) : (
          <p className="text-sm text-mutado">A tarefa fica na sua lista.</p>
        )}

        {r.erro ? (
          <p role="alert" className="text-sm text-erro">
            {r.erro}
          </p>
        ) : null}
        <button type="submit" disabled={enviando || (paraOutros && pessoas.length > 0 && escolhidas.length === 0)} className={`${BOTAO} h-14 text-[17px]`}>
          {enviando ? "Salvando..." : "Salvar tarefa"}
        </button>
      </div>
    </form>
  );
}
