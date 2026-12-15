// Tipos e formatação da agenda. Horários sempre no fuso de Santa Catarina.

export const FUSO = "America/Sao_Paulo";

export type Tipo = "reuniao" | "evento" | "lembrete";
export type Alcance = "pessoal" | "publico" | "todos" | "grupos" | "pessoas";
export type Resposta = "vou" | "talvez" | "nao_vou";
export type Categoria = "conecta_amve" | "cib" | "ecossistema";

export const CATEGORIAS: { valor: Categoria; rotulo: string }[] = [
  { valor: "conecta_amve", rotulo: "Conecta AMVE" },
  { valor: "cib", rotulo: "CIB" },
  { valor: "ecossistema", rotulo: "Ecossistema" },
];
export const NOME_CATEGORIA = Object.fromEntries(CATEGORIAS.map((c) => [c.valor, c.rotulo])) as Record<Categoria, string>;

export type ItemAgenda = {
  id: string;
  tipo: Tipo;
  titulo: string;
  descricao: string | null;
  inicio: string;
  fim: string | null;
  local: string | null;
  link_online: string | null;
  alcance: Alcance;
  criado_por: string | null;
  na_minha: boolean;
  grupos: string[];
  minha_resposta: Resposta | null;
  categorias: Categoria[];
  posso_editar: boolean;
  lembrar_1_dia_antes: boolean;
  imagem_url: string | null;
  formato_id: string | null;
  /** Nome do formato (Café & Conexões, Innovation Day...), vindo da view. */
  formato: string | null;
};

/** Formato de evento cadastrado pelo Admin. */
export type Formato = { id: string; nome: string; ativo: boolean; ordem: number };

export const CAMPOS_AGENDA =
  "id, tipo, titulo, descricao, inicio, fim, local, link_online, alcance, criado_por, na_minha, grupos, minha_resposta, categorias, posso_editar, lembrar_1_dia_antes, imagem_url, formato_id, formato";

export const NOME_TIPO: Record<Tipo, string> = { reuniao: "Reunião", evento: "Evento", lembrete: "Lembrete" };

export const RESPOSTAS: { valor: Resposta; rotulo: string }[] = [
  { valor: "vou", rotulo: "Vou" },
  { valor: "talvez", rotulo: "Talvez" },
  { valor: "nao_vou", rotulo: "Não vou" },
];

const dia = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit" });
const diaLongo = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, weekday: "long", day: "numeric", month: "long" });
const chave = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" });
const hora = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" });

/** 16/01 */
export const formatarDia = (iso: string) => dia.format(new Date(iso));
/** sexta-feira, 16 de janeiro */
export const formatarDiaLongo = (iso: string) => diaLongo.format(new Date(iso));
/** 2027-01-16, para agrupar por dia */
export const chaveDia = (iso: string) => chave.format(new Date(iso));
/** 8h30 */
export function formatarHora(iso: string) {
  const [h, m] = hora.format(new Date(iso)).split(":");
  return m === "00" ? `${Number(h)}h` : `${Number(h)}h${m}`;
}

const partes = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
/** Data e hora locais para preencher o formulário de edição: { data: "2027-01-16", hora: "08:30" }. */
export function dataHoraLocal(iso: string) {
  const p = Object.fromEntries(partes.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { data: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}

/** Início do dia de hoje no fuso local, em ISO, para listar só o que vem pela frente. */
export function inicioDeHoje() {
  return new Date(`${chave.format(new Date())}T00:00:00-03:00`).toISOString();
}

/** Tem confirmação de presença? Compromisso pessoal e lembrete não têm. */
export const temConfirmacao = (e: Pick<ItemAgenda, "alcance" | "tipo">) => e.alcance !== "pessoal" && e.tipo !== "lembrete";

/** "15/12/2026 às 09:30", no fuso de Santa Catarina. */
export function formatarDataHora(iso: string) {
  const d = new Date(iso);
  const data = d.toLocaleDateString("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit", year: "numeric" });
  return `${data} às ${formatarHora(iso)}`;
}

const partesDia = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "numeric", month: "short", weekday: "short" });
/** { dia: "16", mes: "JAN", semana: "SÁB" }, para o número grande dos cards. */
export function partesDaData(iso: string) {
  const p = Object.fromEntries(partesDia.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  const limpar = (s = "") => s.replace(".", "").toUpperCase();
  return { dia: p.day ?? "", mes: limpar(p.month), semana: limpar(p.weekday) };
}

/** Dias inteiros entre hoje e a data (no fuso local): 0 hoje, 1 amanhã. */
export function diasAte(iso: string) {
  const dia = (d: Date) => new Date(`${chave.format(d)}T00:00:00Z`).getTime();
  return Math.round((dia(new Date(iso)) - dia(new Date())) / 86_400_000);
}

/** "hoje", "amanhã", "em 3 dias". */
export function quandoFalta(iso: string) {
  const n = diasAte(iso);
  if (n <= 0) return "hoje";
  if (n === 1) return "amanhã";
  return `em ${n} dias`;
}

/** Ano e mês locais de uma data: "2027-01". */
export const chaveMes = (iso: string) => chaveDia(iso).slice(0, 7);

const NOMES_MES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
/** "2027-01" vira "Janeiro". */
export const nomeDoMes = (mes: string) => NOMES_MES[Number(mes.slice(5, 7)) - 1] ?? "";

/** Soma meses a "2027-01": somarMes("2027-01", 1) = "2027-02". */
export function somarMes(mes: string, n: number) {
  const [a, m] = mes.split("-").map(Number);
  const total = a * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

/** Começo do mês "2027-01" no fuso local, em ISO. */
export const inicioDoMes = (mes: string) => new Date(`${mes}-01T00:00:00-03:00`).toISOString();
