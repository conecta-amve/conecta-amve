import Link from "next/link";
import { redirect } from "next/navigation";

import { criarClienteSupabase } from "@/lib/supabase/server";

/** Área logada: quem ainda está com senha temporária vai primeiro criar a sua. */
export default async function LayoutApp({ children }: LayoutProps<"/">) {
  const supabase = await criarClienteSupabase();
  const { data: claims } = await supabase.auth.getClaims();
  const usuario = claims?.claims?.sub;
  if (!usuario) redirect("/entrar");

  const [{ data: perfil }, { count: coordena }] = await Promise.all([
    supabase.from("perfis").select("eh_admin, senha_temporaria").eq("id", usuario).maybeSingle(),
    supabase.from("membros_grupo").select("grupo_id", { count: "exact", head: true }).eq("usuario_id", usuario).eq("papel", "coordenador"),
  ]);
  if (perfil?.senha_temporaria) redirect("/trocar-senha");

  const verEquipe = Boolean(perfil?.eh_admin || coordena);

  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-md items-center justify-between px-6 pt-6">
        <Link href="/inicio" className="text-lg font-extrabold lowercase">
          conecta <span className="text-roxo-claro">amve</span>
        </Link>
        {verEquipe ? (
          <Link href="/equipe" className="text-sm font-semibold text-roxo-claro">
            Equipe
          </Link>
        ) : null}
      </header>
      {children}
    </div>
  );
}
