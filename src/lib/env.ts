// Variáveis públicas do Supabase. Lidas de forma literal para o Next embutir no build.

export function supabaseUrl(): string {
  const valor = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!valor) {
    throw new Error("Falta NEXT_PUBLIC_SUPABASE_URL no .env.local");
  }
  return valor;
}

export function supabaseAnonKey(): string {
  const valor = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!valor) {
    throw new Error("Falta NEXT_PUBLIC_SUPABASE_ANON_KEY no .env.local");
  }
  return valor;
}
