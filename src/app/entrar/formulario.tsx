"use client";

import { useActionState } from "react";

import { BOTAO, CAMPO, ROTULO } from "@/components/estilos";
import { entrar, type EstadoEntrada } from "./actions";

const inicial: EstadoEntrada = {};

export function FormularioEntrada({ proximo }: { proximo?: string | null }) {
  const [estado, acao, entrando] = useActionState(entrar, inicial);

  return (
    <form action={acao} className="flex flex-col">
      {proximo ? <input type="hidden" name="proximo" value={proximo} /> : null}
      <label htmlFor="email" className={ROTULO}>
        E-mail
      </label>
      <input
        id="email"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="username"
        required
        defaultValue={estado.email}
        placeholder="seu@email.com"
        className={CAMPO}
      />
      <label htmlFor="senha" className={`${ROTULO} mt-5`}>
        Senha
      </label>
      <input id="senha" name="senha" type="password" autoComplete="current-password" required className={CAMPO} />
      {estado.erro ? (
        <p role="alert" className="mt-3 text-sm text-erro">
          {estado.erro}
        </p>
      ) : null}
      <button type="submit" disabled={entrando} className={`${BOTAO} mt-6`}>
        {entrando ? "Entrando..." : "Entrar"}
      </button>
      <p className="mt-4 text-center text-xs text-mutado">
        Primeiro acesso ou esqueceu a senha? Peça uma senha nova ao coordenador do seu grupo.
      </p>
    </form>
  );
}
