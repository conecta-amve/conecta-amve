import { varCor, type CorTipo } from "@/lib/cores";

/** Programa 2027: papéis, objetivos, prioridades e frentes de ação. O Admin edita em Gestão. */
export type SecaoPrograma = "papel_cidades" | "papel_programa" | "objetivo" | "prioridade" | "frente";

export type ItemPrograma = {
  id: string;
  secao: SecaoPrograma;
  titulo: string;
  rotulo: string | null;
  detalhe: string | null;
  ordem: number;
};

export const CAMPOS_PROGRAMA = "id, secao, titulo, rotulo, detalhe, ordem";

export const SECOES: { valor: SecaoPrograma; nome: string; ajuda: string }[] = [
  { valor: "papel_cidades", nome: "Papel dos embaixadores nas cidades", ajuda: "Um item por linha da lista." },
  { valor: "papel_programa", nome: "Papel da Coordenação do Programa", ajuda: "Um item por linha da lista." },
  { valor: "objetivo", nome: "Objetivos do ano", ajuda: "Numerados pela ordem." },
  { valor: "prioridade", nome: "Prioridades", ajuda: "Etiqueta curta (ex.: Maio). No texto, a 1ª linha é a descrição; as outras viram lista." },
  { valor: "frente", nome: "Frentes de ação", ajuda: "No texto, um item por linha. Comece com ? para marcar uma decisão em aberto." },
];

export const VALORES_SECAO = SECOES.map((s) => s.valor);

/** Mesma sequência de cores da página do Planejamento. */
const CORES: CorTipo[] = ["reuniao", "eco", "pessoal", "cib", "conecta"];
export const corDoItem = (i: number) => varCor(CORES[i % CORES.length]);

/** Linhas do texto, sem as vazias. */
export const linhas = (texto: string | null) =>
  (texto ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
