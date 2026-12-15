/** Metas 2027 por grupo. O geral junta os grupos conforme o indicador. */
export type Indicador = "manual" | "eventos_formato" | "reunioes" | "presenca_media" | "embaixadores_ativos" | "helices";

export type Meta = {
  id: string;
  item_id: string | null;
  titulo: string;
  indicador: Indicador;
  formato_id: string | null;
  alvo_padrao: number | null;
  ano: number;
  ordem: number;
  ativo: boolean;
};

export const CAMPOS_META = "id, item_id, titulo, indicador, formato_id, alvo_padrao, ano, ordem, ativo";

export type LinhaPainel = { meta_id: string; grupo_id: string; alvo: number | null; realizado: number | null };

type Consolida = "soma" | "media" | "grupos";

export const INDICADORES: { valor: Indicador; rotulo: string; consolida: Consolida; sufixo?: string }[] = [
  { valor: "manual", rotulo: "Manual (o Admin lança)", consolida: "soma" },
  { valor: "eventos_formato", rotulo: "Eventos realizados de um formato", consolida: "soma" },
  { valor: "reunioes", rotulo: "Reuniões realizadas", consolida: "soma" },
  { valor: "presenca_media", rotulo: "Presença média nas reuniões", consolida: "media", sufixo: "%" },
  { valor: "embaixadores_ativos", rotulo: "Embaixadores ativos", consolida: "soma" },
  { valor: "helices", rotulo: "Hélices representadas", consolida: "grupos" },
];

export const VALORES_INDICADOR = INDICADORES.map((i) => i.valor);
export const infoIndicador = (i: Indicador) => INDICADORES.find((x) => x.valor === i) ?? INDICADORES[0];

const num = (v: number | string | null | undefined) => (v === null || v === undefined || v === "" ? null : Number(v));

/** Percentual de avanço (0 a 100), ou null quando não há alvo. */
export function avanco(alvoBruto: number | string | null, realizadoBruto: number | string | null) {
  const alvo = num(alvoBruto);
  const realizado = num(realizadoBruto);
  if (alvo === null || realizado === null) return null;
  if (alvo === 0) return 100;
  return Math.max(0, Math.min(100, Math.round((realizado / alvo) * 100)));
}

/** O geral: soma dos grupos, média (presença) ou quantos grupos chegaram lá (hélices). */
export function consolidar(meta: Pick<Meta, "indicador">, linhas: LinhaPainel[]) {
  const modo = infoIndicador(meta.indicador).consolida;
  const alvos = linhas.map((l) => num(l.alvo)).filter((v): v is number => v !== null);
  const feitos = linhas.map((l) => num(l.realizado)).filter((v): v is number => v !== null);
  if (modo === "grupos") {
    const comAlvo = linhas.filter((l) => num(l.alvo) !== null);
    if (!comAlvo.length) return { alvo: null, realizado: null, grupos: true };
    return { alvo: comAlvo.length, realizado: comAlvo.filter((l) => (num(l.realizado) ?? 0) >= (num(l.alvo) ?? 0)).length, grupos: true };
  }
  if (modo === "media") {
    const media = (v: number[]) => (v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null);
    return { alvo: media(alvos), realizado: media(feitos), grupos: false };
  }
  const soma = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) : null);
  return { alvo: soma(alvos), realizado: soma(feitos) ?? (meta.indicador === "manual" ? null : 0), grupos: false };
}

/** Número para exibir: inteiro quando der, com vírgula quando não. */
export const formatarNumero = (v: number | string | null) =>
  v === null ? "-" : Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
