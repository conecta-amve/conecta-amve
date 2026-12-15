export const TEMAS = [
  { valor: "escuro", rotulo: "Escuro", detalhe: "Fundo preto, o visual original do app." },
  { valor: "claro", rotulo: "Claro", detalhe: "Fundo claro, melhor no sol." },
  { valor: "auto", rotulo: "Automático", detalhe: "Segue o tema do celular." },
] as const;

export type Tema = (typeof TEMAS)[number]["valor"];

export const COOKIE_TEMA = "tema";

export const lerTema = (valor: string | undefined): Tema => (TEMAS.some((t) => t.valor === valor) ? (valor as Tema) : "escuro");
