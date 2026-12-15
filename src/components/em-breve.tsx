/** Tela de destino provisória: o menu já leva até ela, o conteúdo vem depois. */
export function EmBreve({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="px-7 py-10">
      <h1 className="text-xl font-semibold">{titulo}</h1>
      <div className="mt-6 rounded-2xl bg-superficie p-5 ring-1 ring-borda">
        <p className="text-sm font-semibold text-roxo-claro">Em construção</p>
        <p className="mt-2 text-sm text-mutado">{texto}</p>
      </div>
    </div>
  );
}
