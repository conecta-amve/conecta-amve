import type { Metadata } from "next";

import { FormularioTroca } from "./formulario";

export const metadata: Metadata = { title: "Criar sua senha" };

export default function TrocarSenha() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-12">
      <h1 className="text-2xl font-extrabold">Crie a sua senha</h1>
      <p className="mt-2 mb-8 text-sm text-mutado">Você entrou com uma senha temporária. Escolha uma senha só sua para continuar.</p>
      <FormularioTroca />
    </main>
  );
}
