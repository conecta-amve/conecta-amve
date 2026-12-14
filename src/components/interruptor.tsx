/**
 * Botão deslizante Ativo/Inativo. Cada toque envia o formulário com o valor contrário.
 * Funciona sem JavaScript.
 */
export function Interruptor({
  acao,
  id,
  ativo,
  rotulo,
}: {
  acao: (formData: FormData) => Promise<void>;
  id: string;
  ativo: boolean;
  rotulo: string;
}) {
  return (
    <form action={acao} className="flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="valor" value={String(!ativo)} />
      <span className={`w-12 text-right text-[11px] font-semibold ${ativo ? "text-roxo-claro" : "text-mutado"}`}>{ativo ? "Ativo" : "Inativo"}</span>
      <button
        type="submit"
        role="switch"
        aria-checked={ativo}
        aria-label={`${rotulo}: ${ativo ? "ativo" : "inativo"}`}
        className={`flex h-7 w-12 shrink-0 items-center rounded-full p-[3px] ${ativo ? "justify-end bg-roxo" : "justify-start bg-borda"}`}
      >
        <span className="size-[22px] rounded-full bg-white" />
      </button>
    </form>
  );
}
