"use client";

import { useActionState, useState } from "react";

import { BOTAO, CAMPO, ROTULO } from "@/components/estilos";
import { cadastrarPessoa, criarGrupo, gerarNovaSenha, type Resultado } from "./actions";

const inicial: Resultado = {};

function Aviso({ r }: { r: Resultado }) {
  if (r.erro) {
    return (
      <p role="alert" className="mt-3 text-sm text-erro">
        {r.erro}
      </p>
    );
  }
  if (!r.ok) return null;
  return (
    <div role="status" className="mt-3 rounded-xl bg-roxo/30 p-4 text-sm ring-1 ring-roxo">
      <p className="font-semibold">{r.ok}</p>
      {r.senha ? (
        <>
          <p className="mt-2">Mande para a pessoa (só aparece agora):</p>
          <p className="mt-1 select-all rounded-lg bg-fundo px-3 py-2 font-mono">
            Login: {r.para}
            <br />
            Senha temporária: {r.senha}
          </p>
          <p className="mt-2 text-xs text-mutado">No primeiro acesso ela cria a própria senha.</p>
        </>
      ) : null}
    </div>
  );
}

export function NovoGrupo() {
  const [r, acao, enviando] = useActionState(criarGrupo, inicial);
  return (
    <form action={acao} className="flex flex-col">
      <label className={ROTULO}>
        Nome do grupo
        <input name="nome" required className={CAMPO} placeholder="Ex.: Gaspar" />
      </label>
      <label className={`${ROTULO} mt-4`}>
        Cidade
        <input name="cidade" className={CAMPO} />
      </label>
      <button type="submit" disabled={enviando} className={`${BOTAO} mt-5`}>
        {enviando ? "Criando..." : "Criar grupo"}
      </button>
      <Aviso r={r} />
    </form>
  );
}

type Grupo = { id: string; nome: string };

export function NovaPessoa({ grupos, ehAdmin }: { grupos: Grupo[]; ehAdmin: boolean }) {
  const [r, acao, enviando] = useActionState(cadastrarPessoa, inicial);
  const [papel, setPapel] = useState("embaixador");
  return (
    <form action={acao} className="flex flex-col">
      <label className={ROTULO}>
        Nome
        <input name="nome" required className={CAMPO} />
      </label>
      <label className={`${ROTULO} mt-4`}>
        E-mail
        <input name="email" type="email" inputMode="email" required className={CAMPO} />
      </label>
      {ehAdmin ? (
        <label className={`${ROTULO} mt-4`}>
          Papel
          <select name="papel" value={papel} onChange={(e) => setPapel(e.target.value)} className={CAMPO}>
            <option value="embaixador">Embaixador</option>
            <option value="coordenador">Coordenador</option>
            <option value="admin">Admin</option>
          </select>
        </label>
      ) : (
        <input type="hidden" name="papel" value="embaixador" />
      )}
      {papel !== "admin" ? (
        <label className={`${ROTULO} mt-4`}>
          Grupo
          <select name="grupo" required className={CAMPO} defaultValue="">
            <option value="" disabled>
              Escolha
            </option>
            {grupos.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nome}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <button type="submit" disabled={enviando} className={`${BOTAO} mt-5`}>
        {enviando ? "Cadastrando..." : "Cadastrar"}
      </button>
      <Aviso r={r} />
    </form>
  );
}

export function NovaSenha({ usuario, nome }: { usuario: string; nome: string }) {
  const [r, acao, enviando] = useActionState(gerarNovaSenha, inicial);
  return (
    <form action={acao}>
      <input type="hidden" name="usuario" value={usuario} />
      <input type="hidden" name="nome" value={nome} />
      <button type="submit" disabled={enviando} className="text-xs font-semibold text-roxo-claro underline disabled:opacity-60">
        {enviando ? "Gerando..." : "Gerar senha nova"}
      </button>
      <Aviso r={r} />
    </form>
  );
}
