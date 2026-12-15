/**
 * As quatro hélices do programa. O código gravado no perfil não mudou (governo, empresa,
 * academia, sociedade_civil); só o nome que aparece na tela, como no Planejamento 2027.
 */
export type Helice = "governo" | "empresa" | "academia" | "sociedade_civil";

export const HELICES: { valor: Helice; rotulo: string; cor: string }[] = [
  { valor: "governo", rotulo: "Poder público", cor: "var(--cor-reuniao)" },
  { valor: "empresa", rotulo: "Iniciativa privada", cor: "var(--cor-eco)" },
  { valor: "academia", rotulo: "Instituições de ensino", cor: "var(--cor-conecta)" },
  { valor: "sociedade_civil", rotulo: "Sociedade civil", cor: "var(--cor-pessoal)" },
];

export const NOME_HELICE: Record<string, string> = Object.fromEntries(HELICES.map((h) => [h.valor, h.rotulo]));

export const VALORES_HELICE: string[] = HELICES.map((h) => h.valor);

/** Quantas pessoas de cada hélice, a partir dos perfis. Calculado, nunca gravado. */
export function contarHelices(helices: (string | null | undefined)[]) {
  const conta = new Map<string, number>();
  for (const h of helices) if (h) conta.set(h, (conta.get(h) ?? 0) + 1);
  return conta;
}

export type GrupoDaPessoa = { papel: "coordenador" | "embaixador"; grupos: { id: string; nome: string; ativo: boolean } | null };
