export type Prioridade = "baixa" | "media" | "alta";

export const PRIORIDADES: { valor: Prioridade; rotulo: string }[] = [
  { valor: "alta", rotulo: "Alta" },
  { valor: "media", rotulo: "Média" },
  { valor: "baixa", rotulo: "Baixa" },
];

export const NOME_PRIORIDADE: Record<Prioridade, string> = { alta: "Alta", media: "Média", baixa: "Baixa" };

const dia = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit" });
/** Data de entrega (coluna date, sem fuso): 2027-01-16 vira 16/01. */
export const formatarEntrega = (data: string) => dia.format(new Date(`${data}T00:00:00Z`));
