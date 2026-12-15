import type { ItemAgenda } from "@/lib/eventos";

/** Cor de cada tipo de compromisso, a mesma no calendário, na faixa do card e na etiqueta. */
export type CorTipo = "reuniao" | "conecta" | "cib" | "eco" | "pessoal";

export const LEGENDA: { cor: CorTipo; rotulo: string }[] = [
  { cor: "reuniao", rotulo: "Reunião" },
  { cor: "conecta", rotulo: "Conecta AMVE" },
  { cor: "cib", rotulo: "CIB" },
  { cor: "eco", rotulo: "Ecossistema" },
  { cor: "pessoal", rotulo: "Pessoal" },
];

const ROTULO = Object.fromEntries(LEGENDA.map((l) => [l.cor, l.rotulo])) as Record<CorTipo, string>;

/** Variável CSS da cor, que muda sozinha no tema claro. */
export const varCor = (cor: CorTipo) => `var(--cor-${cor})`;

/** Reunião é roxa; pessoal e lembrete, verdes; evento leva a cor da primeira categoria (sem categoria, turquesa). */
export function corDoEvento(e: Pick<ItemAgenda, "tipo" | "alcance" | "categorias">): CorTipo {
  if (e.tipo === "reuniao") return "reuniao";
  if (e.alcance === "pessoal" || e.tipo === "lembrete") return "pessoal";
  const c = e.categorias?.[0];
  if (c === "cib") return "cib";
  if (c === "ecossistema") return "eco";
  return "conecta";
}

/** Texto da etiqueta: o tipo de cor, ou "Evento" quando o evento não tem categoria. */
export function etiquetaDoEvento(e: Pick<ItemAgenda, "tipo" | "alcance" | "categorias">) {
  const cor = corDoEvento(e);
  if (cor === "conecta" && !e.categorias?.length) return "Evento";
  if (cor === "pessoal" && e.tipo === "lembrete") return "Lembrete";
  return ROTULO[cor];
}
