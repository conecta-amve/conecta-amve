export type Situacao = "nova" | "lida" | "resolvida";

export const NOME_SITUACAO: Record<Situacao, string> = { nova: "Nova", lida: "Lida", resolvida: "Resolvida" };

export const COR_SITUACAO: Record<Situacao, string> = {
  nova: "bg-[#A2C43A] text-[#0a0a0a]",
  lida: "bg-elevado text-suave",
  resolvida: "bg-roxo text-white",
};

const data = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" });
export const dataSugestao = (iso: string) => data.format(new Date(iso));
