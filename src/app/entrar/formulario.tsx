"use client";

import { useActionState } from "react";

import { confirmarCodigo, enviarCodigo, type EstadoEntrada } from "./actions";

const inicial: EstadoEntrada = { etapa: "email" };
const CAMPO =
  "mt-2 h-12 rounded-xl bg-superficie px-4 text-base text-texto ring-1 ring-borda outline-none ring-inset placeholder:text-mutado focus:ring-roxo-claro";
const BOTAO = "mt-5 h-12 rounded-xl bg-roxo text-sm font-bold text-white disabled:opacity-60";

export function FormularioEntrada({ proximo }: { proximo?: string | null }) {
  const [envio, pedir, enviando] = useActionState(enviarCodigo, inicial);
  const [conferencia, conferir, conferindo] = useActionState(confirmarCodigo, inicial);

  if (envio.etapa !== "codigo") {
    return (
      <form action={pedir} className="flex flex-col">
        <label htmlFor="email" className="text-sm font-semibold">
          E-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          defaultValue={envio.email}
          placeholder="seu@email.com"
          className={CAMPO}
        />
        <p className="mt-2 text-xs text-mutado">Use o e-mail em que você recebeu o convite.</p>
        {envio.erro ? (
          <p role="alert" className="mt-3 text-sm text-erro">
            {envio.erro}
          </p>
        ) : null}
        <button type="submit" disabled={enviando} className={BOTAO}>
          {enviando ? "Enviando..." : "Receber código"}
        </button>
      </form>
    );
  }

  return (
    <form action={conferir} className="flex flex-col">
      <input type="hidden" name="email" value={envio.email} />
      {proximo ? <input type="hidden" name="proximo" value={proximo} /> : null}
      <p className="text-sm text-mutado">
        Enviamos um código para <b className="text-texto">{envio.email}</b>.
      </p>
      <label htmlFor="codigo" className="mt-5 text-sm font-semibold">
        Código
      </label>
      <input
        id="codigo"
        name="codigo"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={10}
        required
        placeholder="Código do e-mail"
        className={`${CAMPO} tracking-[0.2em]`}
      />
      {conferencia.erro ? (
        <p role="alert" className="mt-3 text-sm text-erro">
          {conferencia.erro}
        </p>
      ) : null}
      <button type="submit" disabled={conferindo} className={BOTAO}>
        {conferindo ? "Entrando..." : "Entrar"}
      </button>
    </form>
  );
}
