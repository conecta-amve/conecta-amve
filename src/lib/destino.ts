/** Para onde voltar depois de entrar. Só caminhos internos do app. */
export function destinoSeguro(valor: unknown): string | null {
  if (typeof valor !== "string" || valor.length > 200) return null;
  if (!valor.startsWith("/") || valor.startsWith("//") || valor.includes("\\")) return null;
  if (!/^\/[\w\-/]*(\?[\w\-=&]*)?$/.test(valor)) return null;
  if (valor.startsWith("/entrar")) return null;
  return valor;
}
