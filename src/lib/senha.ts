import { randomInt } from "node:crypto";

// Sem letras e números que se confundem (l, 1, o, 0), para ditar ou mandar no WhatsApp.
const LETRAS = "abcdefghjkmnpqrstuvwxyz";
const NUMEROS = "23456789";

/** Senha temporária fácil de digitar no celular, por exemplo "kmtp-4827". */
export function gerarSenhaTemporaria(): string {
  const parte = (fonte: string, n: number) => Array.from({ length: n }, () => fonte[randomInt(fonte.length)]).join("");
  return `${parte(LETRAS, 4)}-${parte(NUMEROS, 4)}`;
}

export const SENHA_MINIMA = 8;
