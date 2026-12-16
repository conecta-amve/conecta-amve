import type { Metadata } from "next";
import Link from "next/link";

import { CartaoEvento } from "@/components/cartao-evento";
import { corDoEvento, LEGENDA, varCor } from "@/lib/cores";
import { CAMPOS_AGENDA, CATEGORIAS, chaveDia, inicioDeHoje, inicioDoMes, nomeDoMes, somarMes, type ItemAgenda } from "@/lib/eventos";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Agenda" };

const FILTROS = [
  { valor: "minha", rotulo: "Minha" },
  { valor: "grupo", rotulo: "Grupo" },
  { valor: "todos", rotulo: "Todos" },
] as const;

const SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];

/**
 * Uma agenda só, com filtros Minha, Grupo e Todos, mês a mês: mini calendário colorido
 * pelo tipo e a lista do mês. Quem vê o quê é decidido pela RLS.
 */
export default async function Agenda({ searchParams }: PageProps<"/agenda">) {
  const parametros = await searchParams;
  const sessao = await carregarSessao();
  const grupos = sessao?.grupos ?? [];
  const filtro = FILTROS.some((f) => f.valor === parametros.filtro) ? String(parametros.filtro) : "minha";
  const grupo = grupos.find((g) => g.id === parametros.grupo)?.id ?? grupos[0]?.id;
  const categoria = CATEGORIAS.find((c) => c.valor === parametros.cat)?.valor;
  const supabase = await criarClienteSupabase();
  const { data: listaFormatos } = await supabase.from("formatos_evento").select("id, nome").eq("ativo", true).order("ordem").order("nome");
  const formatos = listaFormatos ?? [];
  const formato = formatos.find((f) => f.id === parametros.fmt)?.id;
  const hoje = chaveDia(new Date().toISOString());
  const mesAtual = hoje.slice(0, 7);
  const mes = typeof parametros.mes === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(parametros.mes) ? parametros.mes : mesAtual;
  const link = (mudar: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const atual = {
      filtro,
      grupo: filtro === "grupo" ? grupo : undefined,
      cat: categoria,
      fmt: formato,
      mes: mes === mesAtual ? undefined : mes,
      ...mudar,
    };
    for (const [k, v] of Object.entries(atual)) if (v) p.set(k, v);
    return `/agenda?${p.toString()}`;
  };

  let consulta = supabase
    .from("agenda")
    .select(CAMPOS_AGENDA)
    .gte("inicio", inicioDoMes(mes))
    .lt("inicio", inicioDoMes(somarMes(mes, 1)))
    .order("inicio")
    .limit(200);
  if (categoria) consulta = consulta.contains("categorias", [categoria]);
  if (formato) consulta = consulta.eq("formato_id", formato);
  if (filtro === "minha") consulta = consulta.eq("na_minha", true);
  if (filtro === "grupo")
    consulta = grupo ? consulta.contains("grupos", [grupo]) : consulta.eq("id", "00000000-0000-0000-0000-000000000000");
  const { data } = await consulta.returns<ItemAgenda[]>();
  const eventos = data ?? [];
  const passou = (e: ItemAgenda) => e.inicio < inicioDeHoje();

  // Cor de cada dia no calendário: a do primeiro compromisso do dia.
  const corDoDia = new Map<string, string>();
  for (const e of eventos) if (!corDoDia.has(chaveDia(e.inicio))) corDoDia.set(chaveDia(e.inicio), varCor(corDoEvento(e)));
  const [ano, numMes] = mes.split("-").map(Number);
  const vazios = new Date(Date.UTC(ano, numMes - 1, 1)).getUTCDay();
  const diasNoMes = new Date(Date.UTC(ano, numMes, 0)).getUTCDate();
  // O primeiro compromisso de cada dia recebe a âncora que o calendário usa.
  const ancoras = new Set(eventos.filter((e, i) => i === 0 || chaveDia(eventos[i - 1].inicio) !== chaveDia(e.inicio)).map((e) => e.id));

  const nomeGrupo = grupos.length === 1 ? grupos[0].nome : "Grupo";
  const nomeMes = nomeDoMes(mes);

  return (
    <div className="px-5 pt-[22px]">
      <p className="rotulo mb-2 text-rotulo">
        Agenda · {nomeMes} {ano}
      </p>
      <h1 className="text-[22px] leading-[1.18] tracking-[-0.02em]">Os encontros do mês, num olhar.</h1>

      <nav aria-label="Filtro da agenda" className="mt-[18px] flex gap-2">
        {FILTROS.map((f) => (
          <Link
            key={f.valor}
            href={link({ filtro: f.valor, grupo: undefined })}
            aria-current={filtro === f.valor ? "page" : undefined}
            className={`h-9 rounded-full border px-4 font-titulo text-xs leading-[34px] font-semibold ${filtro === f.valor ? "border-texto bg-texto text-fundo" : "border-borda"}`}
          >
            {f.valor === "grupo" ? nomeGrupo : f.rotulo}
          </Link>
        ))}
      </nav>

      {filtro === "grupo" && grupos.length > 1 ? (
        <nav aria-label="Grupo" className="mt-3 flex flex-wrap gap-2">
          {grupos.map((g) => (
            <Link
              key={g.id}
              href={link({ grupo: g.id })}
              aria-current={grupo === g.id ? "page" : undefined}
              className={`h-8 rounded-full border px-3 text-xs leading-[30px] font-semibold ${grupo === g.id ? "border-reuniao text-texto" : "border-borda text-mutado"}`}
            >
              {g.nome}
            </Link>
          ))}
        </nav>
      ) : null}

      <nav aria-label="Categoria" className="mt-3 flex flex-wrap gap-2">
        {[{ valor: undefined, rotulo: "Todas" }, ...CATEGORIAS].map((c) => (
          <Link
            key={c.rotulo}
            href={link({ cat: c.valor })}
            aria-current={categoria === c.valor ? "page" : undefined}
            className={`h-8 rounded-full border px-3 text-xs leading-[30px] font-semibold ${categoria === c.valor ? "border-reuniao text-texto" : "border-borda text-mutado"}`}
          >
            {c.rotulo}
          </Link>
        ))}
      </nav>

      {formatos.length ? (
        <nav aria-label="Formato" className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1">
          {[{ id: undefined, nome: "Todos os formatos" }, ...formatos].map((f) => (
            <Link
              key={f.nome}
              href={link({ fmt: f.id })}
              aria-current={formato === f.id ? "page" : undefined}
              className={`h-8 shrink-0 rounded-full border px-3 text-xs leading-[30px] font-semibold whitespace-nowrap ${formato === f.id ? "border-reuniao text-texto" : "border-borda text-mutado"}`}
            >
              {f.nome}
            </Link>
          ))}
        </nav>
      ) : null}

      <ul aria-label="Legenda de cores" className="mt-3.5 flex flex-wrap gap-x-3.5 gap-y-1.5 text-xs text-mutado">
        {LEGENDA.map((l) => (
          <li key={l.cor} className="flex items-center gap-1.5">
            <i aria-hidden="true" className="size-2.5 rounded-[3px]" style={{ background: varCor(l.cor) }} />
            {l.rotulo}
          </li>
        ))}
      </ul>

      {/* Computador: calendário fixo à esquerda e lista à direita. */}
      <div className="lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        <section
          aria-label={`Calendário de ${nomeMes}`}
          className="mt-[18px] rounded-[14px] lg:sticky lg:top-4 border border-borda bg-superficie px-3 pt-3.5 pb-3"
        >
          <div className="mb-2.5 flex items-center justify-between px-1">
            <Link
              href={link({ mes: somarMes(mes, -1) })}
              aria-label="Mês anterior"
              className="flex size-9 items-center justify-center rounded-full border border-borda"
            >
              ‹
            </Link>
            <span className="font-titulo text-sm font-semibold">
              {nomeMes}
              {ano !== Number(mesAtual.slice(0, 4)) ? ` ${ano}` : ""}
            </span>
            <Link
              href={link({ mes: somarMes(mes, 1) })}
              aria-label="Próximo mês"
              className="flex size-9 items-center justify-center rounded-full border border-borda"
            >
              ›
            </Link>
          </div>
          <div aria-hidden="true" className="mb-1 grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-mutado">
            {SEMANA.map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: vazios }, (_, i) => (
              <span key={`v${i}`} className="h-[34px]" />
            ))}
            {Array.from({ length: diasNoMes }, (_, i) => {
              const n = i + 1;
              const dia = `${mes}-${String(n).padStart(2, "0")}`;
              const cor = corDoDia.get(dia);
              const classe = `flex h-[34px] items-center justify-center rounded-full font-titulo text-xs ${dia === hoje ? "ring-[1.5px] ring-texto ring-inset" : ""}`;
              return cor ? (
                <a key={dia} href={`#dia-${dia}`} className={`${classe} font-semibold text-sobre-cor`} style={{ background: cor }}>
                  {n}
                </a>
              ) : (
                <span key={dia} className={`${classe} font-medium ${dia === hoje ? "text-texto" : "text-apagado"}`}>
                  {n}
                </span>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="lista" className="pt-6 lg:pt-[18px]">
          <h2 id="lista" className="rotulo mb-3 text-eco">
            {eventos.length} {eventos.length === 1 ? "compromisso" : "compromissos"} em {nomeMes.toLowerCase()}
          </h2>
          {eventos.length === 0 ? (
            <p className="text-sm text-mutado">
              {filtro === "grupo" && !grupo ? "Você ainda não está em nenhum grupo." : "Nada agendado neste mês."}
            </p>
          ) : (
            <ul className="flex flex-col gap-2.5 md:grid md:grid-cols-2 md:items-start lg:flex lg:items-stretch">
              {eventos.map((e) => {
                return (
                  <li
                    key={e.id}
                    id={ancoras.has(e.id) ? `dia-${chaveDia(e.inicio)}` : undefined}
                    className={`scroll-mt-4 ${passou(e) ? "opacity-60" : ""}`}
                  >
                    <CartaoEvento evento={e} confirmar={!passou(e)} />
                  </li>
                );
              })}
            </ul>
          )}
          <Link href={link({ mes: somarMes(mes, 1) })} className="mt-4 block text-right text-xs text-mutado">
            Ver {nomeDoMes(somarMes(mes, 1)).toLowerCase()} ›
          </Link>
        </section>
      </div>

      <Link
        href="/agenda/novo"
        aria-label="Novo compromisso"
        className="botao-flutuante z-10 flex size-14 items-center justify-center rounded-full bg-roxo font-titulo text-[22px] leading-none font-medium shadow-[0_8px_24px_rgba(102,0,144,0.45)]"
      >
        +
      </Link>
    </div>
  );
}
