import { contarHelices, HELICES } from "@/lib/embaixadores";

/** Quadro das quatro hélices de um grupo: quem já participa e qual falta convidar. */
export function QuadroHelices({ grupo, helices }: { grupo: string; helices: (string | null | undefined)[] }) {
  const conta = contarHelices(helices);
  const presentes = HELICES.filter((h) => conta.get(h.valor)).length;
  const semHelice = helices.filter((h) => !h).length;

  return (
    <section aria-labelledby="helices">
      <h2 id="helices" className="rotulo mb-1.5 text-eco">
        Quatro hélices
      </h2>
      <p className="mb-2.5 font-titulo text-sm leading-snug font-medium">
        {presentes} de 4 hélices já participam em {grupo}.
      </p>
      <ul className="rounded-xl border border-borda bg-superficie px-4 pt-0.5 pb-1">
        {HELICES.map((h, i) => {
          const n = conta.get(h.valor) ?? 0;
          return (
            <li key={h.valor} className={`flex items-center gap-2.5 py-[11px] ${i ? "border-t border-borda" : ""}`}>
              <span
                aria-hidden="true"
                className={`flex size-[22px] items-center justify-center rounded-full font-titulo text-xs font-semibold ${n ? "text-sobre-cor" : "border-[1.5px]"}`}
                style={n ? { background: h.cor } : { borderColor: "var(--cor-eco)", color: "var(--cor-eco)" }}
              >
                {n ? "✓" : "?"}
              </span>
              <span className="flex-1 text-[13px] font-semibold">{h.rotulo}</span>
              <span className="text-xs text-mutado">{n ? `${n} ${n === 1 ? "pessoa" : "pessoas"}` : "falta convidar"}</span>
            </li>
          );
        })}
      </ul>
      {semHelice ? (
        <p className="mt-2 text-xs text-mutado">
          {semHelice === 1 ? "1 pessoa ainda não informou" : `${semHelice} pessoas ainda não informaram`} a hélice no perfil.
        </p>
      ) : null}
    </section>
  );
}

/** Matriz para o Admin: cada grupo com a contagem de pessoas por hélice. */
export function MatrizHelices({ grupos }: { grupos: { id: string; nome: string; helices: (string | null)[] }[] }) {
  return (
    <section aria-labelledby="matriz" className="mt-6">
      <h2 id="matriz" className="rotulo mb-1.5 px-2 text-eco">
        Hélices por grupo
      </h2>
      <p className="mb-3 px-2 text-xs text-mutado">Pessoas de cada hélice nos grupos ativos, pelo perfil de cada um. Zero em coral: falta convidar.</p>
      <div className="overflow-x-auto rounded-xl border border-borda bg-superficie">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-mutado">
              <th scope="col" className="px-3 py-2.5 font-medium">
                Grupo
              </th>
              {HELICES.map((h) => (
                <th key={h.valor} scope="col" className="px-1.5 py-2.5 text-center font-medium">
                  <span className="mx-auto mb-1 block size-2.5 rounded-[3px]" style={{ background: h.cor }} aria-hidden="true" />
                  {h.rotulo.split(" ")[0]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grupos.map((g) => {
              const conta = contarHelices(g.helices);
              const completas = HELICES.filter((h) => conta.get(h.valor)).length;
              return (
                <tr key={g.id} className="border-t border-borda">
                  <th scope="row" className="px-3 py-2.5 font-semibold">
                    {g.nome}
                    <span className="block text-[10px] font-normal text-mutado">{completas} de 4</span>
                  </th>
                  {HELICES.map((h) => {
                    const n = conta.get(h.valor) ?? 0;
                    return (
                      <td key={h.valor} className={`px-1.5 py-2.5 text-center font-titulo text-sm font-semibold ${n ? "" : "text-eco"}`}>
                        {n}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
