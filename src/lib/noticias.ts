export type Noticia = {
  id: string;
  titulo: string;
  texto: string;
  capa_url: string | null;
  alcance: "todos" | "grupos";
  criado_por: string | null;
  criado_em: string;
};

export const CAMPOS_NOTICIA = "id, titulo, texto, capa_url, alcance, criado_por, criado_em";

const data = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" });
export const formatarData = (iso: string) => data.format(new Date(iso));
