export type ConversaResumo = {
  id: string;
  tipo: "direta" | "grupo";
  titulo: string | null;
  outro_id: string | null;
  foto_url: string | null;
  ultima_texto: string | null;
  ultima_em: string | null;
  nao_lidas: number;
};

const FUSO = "America/Sao_Paulo";

/** Hora se for hoje, senão dia e mês. */
export function quandoCurto(iso: string) {
  const data = new Date(iso);
  const dia = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: FUSO });
  if (dia(data) === dia(new Date())) {
    return data.toLocaleTimeString("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" });
  }
  return data.toLocaleDateString("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit" });
}

export function horaMensagem(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" });
}

export function diaMensagem(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", { timeZone: FUSO, weekday: "long", day: "2-digit", month: "long" });
}
