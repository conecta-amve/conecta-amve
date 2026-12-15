export type Tema = "escuro" | "claro";

export const COOKIE_TEMA = "tema";

export const lerTema = (valor: string | undefined): Tema => (valor === "claro" ? "claro" : "escuro");
