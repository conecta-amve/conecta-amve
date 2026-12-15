import type { Metadata } from "next";
import { cookies } from "next/headers";

import { COOKIE_TEMA, lerTema, TEMAS } from "@/lib/tema";
import { salvarTema } from "./actions";

export const metadata: Metadata = { title: "Configurações" };

/** Configurações do app. Por enquanto, o tema. */
export default async function Configuracoes() {
  const tema = lerTema((await cookies()).get(COOKIE_TEMA)?.value);

  return (
    <div className="px-6 pt-6">
      <h1 className="text-xl font-bold">Configurações</h1>

      <section aria-labelledby="tema" className="mt-6">
        <h2 id="tema" className="font-corpo text-sm font-semibold text-roxo-claro">
          Tema
        </h2>
        <ul className="mt-2 flex flex-col gap-2">
          {TEMAS.map((t) => (
            <li key={t.valor}>
              <form action={salvarTema}>
                <input type="hidden" name="tema" value={t.valor} />
                <button
                  type="submit"
                  aria-pressed={tema === t.valor}
                  className={`flex min-h-[64px] w-full items-center gap-4 rounded-2xl border px-4 text-left ${tema === t.valor ? "border-roxo-claro bg-roxo-fundo" : "border-borda"}`}
                >
                  <span
                    aria-hidden="true"
                    className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${tema === t.valor ? "border-roxo-claro" : "border-linha-forte"}`}
                  >
                    {tema === t.valor ? <span className="size-2.5 rounded-full bg-roxo-claro" /> : null}
                  </span>
                  <span className="flex flex-col">
                    <span className="text-[17px] font-medium">{t.rotulo}</span>
                    <span className="text-xs text-mutado">{t.detalhe}</span>
                  </span>
                </button>
              </form>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-mutado">Vale para este aparelho.</p>
      </section>
    </div>
  );
}
