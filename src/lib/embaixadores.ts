export const NOME_HELICE: Record<string, string> = {
  governo: "Governo",
  academia: "Academia",
  empresa: "Empresa",
  sociedade_civil: "Sociedade civil",
};

export type GrupoDaPessoa = { papel: "coordenador" | "embaixador"; grupos: { id: string; nome: string; ativo: boolean } | null };
