"use client";

import { useActionState } from "react";

import { BOTAO, CAMPO, ROTULO } from "@/components/estilos";
import { trocarSenha, type EstadoTroca } from "./actions";

const inicial: EstadoTroca = {};

export function FormularioTroca() {
  const [estado, acao, salvando] = useActionState(trocarSenha, inicial);
  return (
    <form action={acao} className="flex flex-col">
      <label htmlFor="senha" className={ROTULO}>
        Senha nova
      </label>
      <input id="senha" name="senha" type="password" autoComplete="new-password" required minLength={8} className={CAMPO} />
      <label htmlFor="repetir" className={`${ROTULO} mt-5`}>
        Repita a senha nova
      </label>
      <input id="repetir" name="repetir" type="password" autoComplete="new-password" required minLength={8} className={CAMPO} />
      <p className="mt-2 text-xs text-mutado">Pelo menos 8 caracteres.</p>
      {estado.erro ? (
        <p role="alert" className="mt-3 text-sm text-erro">
          {estado.erro}
        </p>
      ) : null}
      <button type="submit" disabled={salvando} className={`${BOTAO} mt-6`}>
        {salvando ? "Salvando..." : "Salvar e entrar"}
      </button>
    </form>
  );
}
