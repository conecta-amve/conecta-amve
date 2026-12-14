import type { Metadata } from "next";

import { Logo } from "@/components/logo";
import { marca } from "@/config/marca";
import { destinoSeguro } from "@/lib/destino";
import { FormularioEntrada } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

export default async function Entrar({ searchParams }: PageProps<"/entrar">) {
  const { proximo, inativo } = await searchParams;
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-12">
      <h1>
        <Logo altura={88} />
      </h1>
      <p className="mt-2 mb-8 text-sm text-mutado">{marca.descricao}</p>
      {inativo ? (
        <p role="alert" className="mb-6 rounded-xl bg-superficie p-4 text-sm ring-1 ring-borda">
          Seu acesso está inativo. Fale com a coordenação do programa.
        </p>
      ) : null}
      <FormularioEntrada proximo={destinoSeguro(proximo)} />
    </main>
  );
}
