import { responderPresenca } from "@/app/(app)/agenda/actions";
import { RESPOSTAS, type Resposta } from "@/lib/eventos";

/** Vou, Talvez, Não vou. Funciona sem JavaScript: cada botão envia o formulário. */
export function BotoesPresenca({ evento, atual }: { evento: string; atual: Resposta | null }) {
  return (
    <form action={responderPresenca} role="group" aria-label="Você vai?" className="mt-4 flex gap-2">
      <input type="hidden" name="evento" value={evento} />
      <input type="hidden" name="atual" value={atual ?? ""} />
      {RESPOSTAS.map(({ valor, rotulo }) => {
        const marcado = atual === valor;
        return (
          <button
            key={valor}
            type="submit"
            name="resposta"
            value={valor}
            aria-pressed={marcado}
            className={`h-11 flex-1 rounded-full border font-titulo text-[13px] font-medium ${marcado ? "border-texto bg-texto text-fundo" : "border-borda"}`}
          >
            {rotulo}
          </button>
        );
      })}
    </form>
  );
}
