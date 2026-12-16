import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { salvarSobre } from "./actions";
import { EditorSobre } from "./editor";

export const metadata: Metadata = { title: "Editar Sobre o app" };

export default async function EditarSobre({ searchParams }: PageProps<"/gestao/sobre">) {
  const sessao = await carregarSessao();
  if (!sessao?.ehAdmin) redirect("/gestao");
  const { salvo, erro } = await searchParams;
  const supabase = await criarClienteSupabase();
  const { data } = await supabase.from("textos_app").select("texto").eq("chave", "sobre").maybeSingle();

  return (
    <div className="px-5 pt-6 pb-6">
      <Link href="/gestao" className="px-2 text-xs text-mutado">
        ‹ Gestão
      </Link>
      <h1 className="px-2 pt-2 text-xl font-semibold">Sobre o app</h1>
      <p className="px-2 pt-1 text-sm text-mutado">Use os botões para formatar. Selecione um trecho antes para aplicar nele.</p>

      {salvo ? (
        <p role="status" className="mx-2 mt-4 rounded-lg bg-[#A2C43A] px-3 py-2 text-sm font-medium text-[#0a0a0a]">
          Texto salvo.{" "}
          <Link href="/sobre" className="underline">
            Ver a tela
          </Link>
        </p>
      ) : null}
      {erro ? (
        <p role="alert" className="mx-2 mt-4 rounded-lg bg-erro/15 px-3 py-2 text-sm text-erro">
          Não foi possível salvar agora.
        </p>
      ) : null}

      <form action={salvarSobre} className="mt-4 flex flex-col gap-3 px-2">
        <EditorSobre inicial={data?.texto ?? ""} />
        <button type="submit" className="h-12 rounded-2xl bg-roxo text-[15px] font-semibold text-white">
          Salvar texto
        </button>
      </form>
    </div>
  );
}
