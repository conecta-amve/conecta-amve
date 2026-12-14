/**
 * Aceita o link completo, o endereço sem https ou só o @ do Instagram, e devolve
 * sempre um link https. Vazio vira null. Retorna undefined se não der para entender.
 */
export function normalizarRede(valor: string, rede: "instagram" | "linkedin"): string | null | undefined {
  const v = valor.trim();
  if (!v) return null;
  if (rede === "instagram" && /^@?[\w.]{1,30}$/.test(v)) return `https://instagram.com/${v.replace(/^@/, "")}`;
  const url = /^https?:\/\//i.test(v) ? v.replace(/^http:/i, "https:") : `https://${v}`;
  try {
    const u = new URL(url);
    const dominio = rede === "instagram" ? "instagram.com" : "linkedin.com";
    if (u.hostname !== dominio && !u.hostname.endsWith(`.${dominio}`)) return undefined;
    return u.toString().slice(0, 200);
  } catch {
    return undefined;
  }
}
