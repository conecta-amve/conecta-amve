import type { Metadata } from "next";
import Link from "next/link";

import { Avatar } from "@/components/avatar";
import { CartaoEvento } from "@/components/cartao-evento";
import { NOME_HELICE } from "@/lib/embaixadores";
import { CAMPOS_AGENDA, formatarHora, inicioDeHoje, partesDaData, type ItemAgenda } from "@/lib/eventos";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";
import { RolarAte } from "./rolar-ate";

export const metadata: Metadata = { title: "Reuniões" };

type Membro = { usuario_id: string; perfis: { nome: string; foto_url: string | null; helice: string | null; ativo: boolean } | null };
type Resumo = { reunioes_ano: number; reunioes_feitas: number; presenca_media: number | null };
type Respostas = { vou: number; talvez: number; nao_vou: number };

const HELICES = ["governo", "academia", "empresa", "sociedade_civil"] as const;
const COR_HELICE: Record<(typeof HELICES)[number], string> = {
  governo: "var(--cor-reuniao)",
  academia: "var(--cor-conecta)",
  empresa: "var(--cor-eco)",
  sociedade_civil: "var(--cor-pessoal)",
};

/**
 * Reuniões: o grupo em números (membros, presença média, reuniões no ano, hélices) e a
 * linha do tempo das reuniões da pessoa. Abre na próxima; rolando para cima, as anteriores;
 * para baixo, as futuras. Toda reunião cadastrada na Agenda aparece aqui sozinha.
 */
export default async function Reunioes({ searchParams }: PageProps<"/reunioes">) {
  const parametros = await searchParams;
  const sessao = await carregarSessao();
  const grupos = sessao?.grupos ?? [];
  const grupo = grupos.find((g) => g.id === parametros.grupo) ?? grupos[0];
  const ano = new Date().getFullYear();

  const supabase = await criarClienteSupabase();
  const hoje = inicioDeHoje();
  const base = () => supabase.from("agenda").select(CAMPOS_AGENDA).eq("tipo", "reuniao").eq("na_minha", true);
  const [{ data: anteriores }, { data: proximas }, membrosRes, resumoRes] = await Promise.all([
    base().lt("inicio", hoje).order("inicio", { ascending: false }).limit(20).returns<ItemAgenda[]>(),
    base().gte("inicio", hoje).order("inicio").limit(50).returns<ItemAgenda[]>(),
    grupo
      ? supabase.from("membros_grupo").select("usuario_id, perfis(nome, foto_url, helice, ativo)").eq("grupo_id", grupo.id).returns<Membro[]>()
      : Promise.resolve({ data: [] as Membro[] }),
    grupo ? supabase.rpc("resumo_grupo", { grupo: grupo.id }) : Promise.resolve({ data: null }),
  ]);
  const passadas = (anteriores ?? []).reverse();
  const futuras = proximas ?? [];
  const proxima = futuras[0];
  const respostas = proxima ? ((await supabase.rpc("resumo_respostas", { evento: proxima.id })).data as Respostas[] | null)?.[0] : undefined;

  const membros = (membrosRes.data ?? []).filter((m) => m.perfis?.ativo !== false && m.perfis);
  const resumo = (resumoRes.data as Resumo[] | null)?.[0];
  const porHelice = new Map<string, number>();
  for (const m of membros) if (m.perfis?.helice) porHelice.set(m.perfis.helice, (porHelice.get(m.perfis.helice) ?? 0) + 1);
  const presentes = HELICES.filter((h) => porHelice.get(h)).length;

  return (
    <div className="px-5 pt-[22px]">
      {grupo ? (
        <>
          <p className="rotulo mb-2 text-rotulo">Grupo · {grupo.nome}</p>
          <h1 className="text-[22px] leading-[1.18] tracking-[-0.02em]">
            {membros.length} {membros.length === 1 ? "embaixador" : "embaixadores"}, {resumo?.reunioes_ano ?? 0}{" "}
            {resumo?.reunioes_ano === 1 ? "reunião" : "reuniões"} em {ano}.
          </h1>

          {grupos.length > 1 ? (
            <nav aria-label="Grupo" className="mt-4 flex flex-wrap gap-2">
              {grupos.map((g) => (
                <Link
                  key={g.id}
                  href={`/reunioes?grupo=${g.id}`}
                  aria-current={grupo.id === g.id ? "page" : undefined}
                  className={`h-8 rounded-full border px-3 text-xs leading-[30px] font-semibold ${grupo.id === g.id ? "border-texto bg-texto text-fundo" : "border-borda text-mutado"}`}
                >
                  {g.nome}
                </Link>
              ))}
            </nav>
          ) : null}

          <div className="mt-[18px] flex items-center pl-2">
            {membros.slice(0, 6).map((m) => (
              <span key={m.usuario_id} className="-ml-2 rounded-full ring-2 ring-fundo">
                <Avatar nome={m.perfis!.nome} foto={m.perfis!.foto_url} tamanho="m" />
              </span>
            ))}
            <Link href={`/embaixadores?busca=${encodeURIComponent(grupo.nome)}`} className="ml-3 text-xs text-mutado">
              {membros.length > 6 ? `+${membros.length - 6} · ` : ""}ver membros
            </Link>
          </div>

          <section aria-label="Números do grupo" className="mt-[18px] grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-t-[3px] border-borda border-t-pessoal bg-superficie p-3.5">
              <span className="block font-titulo text-[22px] leading-none font-semibold text-pessoal">
                {resumo?.presenca_media == null ? "-" : `${resumo.presenca_media}%`}
              </span>
              <span className="mt-1.5 block text-xs text-mutado">presença média do grupo</span>
            </div>
            <div className="rounded-xl border border-t-[3px] border-borda border-t-reuniao bg-superficie p-3.5">
              <span className="block font-titulo text-[22px] leading-none font-semibold text-reuniao">
                {resumo?.reunioes_feitas ?? 0} de {resumo?.reunioes_ano ?? 0}
              </span>
              <span className="mt-1.5 block text-xs text-mutado">reuniões feitas em {ano}</span>
            </div>
          </section>

          <section aria-labelledby="helices" className="pt-[22px]">
            <h2 id="helices" className="rotulo mb-1.5 text-eco">
              Quatro hélices
            </h2>
            <p className="mb-2.5 font-titulo text-sm leading-snug font-medium">
              {presentes} de 4 hélices já participam em {grupo.nome}.
            </p>
            <ul className="rounded-xl border border-borda bg-superficie px-4 pt-0.5 pb-1">
              {HELICES.map((h, i) => {
                const n = porHelice.get(h) ?? 0;
                return (
                  <li key={h} className={`flex items-center gap-2.5 py-[11px] ${i ? "border-t border-borda" : ""}`}>
                    <span
                      aria-hidden="true"
                      className={`flex size-[22px] items-center justify-center rounded-full font-titulo text-xs font-semibold ${n ? "text-sobre-cor" : "border-[1.5px]"}`}
                      style={n ? { background: COR_HELICE[h] } : { borderColor: "var(--cor-eco)", color: "var(--cor-eco)" }}
                    >
                      {n ? "✓" : "?"}
                    </span>
                    <span className="flex-1 text-[13px] font-semibold">{NOME_HELICE[h]}</span>
                    <span className="text-xs text-mutado">{n ? `${n} ${n === 1 ? "pessoa" : "pessoas"}` : "falta convidar"}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      ) : (
        <>
          <p className="rotulo mb-2 text-rotulo">Reuniões</p>
          <h1 className="text-[22px] leading-[1.18] tracking-[-0.02em]">As reuniões do seu grupo aparecem aqui.</h1>
        </>
      )}

      <section aria-labelledby="linha" className="pt-[22px]">
        <h2 id="linha" className="rotulo mb-3 text-rotulo">
          Linha do tempo das reuniões
        </h2>
        {passadas.length === 0 && futuras.length === 0 ? <p className="text-sm text-mutado">Nenhuma reunião por enquanto.</p> : null}

        <ol className="relative flex flex-col gap-3">
          <span aria-hidden="true" className="absolute top-2.5 bottom-2.5 left-1.5 w-0.5 bg-borda" />
          {passadas.map((r) => (
            <li key={r.id} className="relative flex items-start gap-3.5 opacity-80">
              <Marca tipo="passada" />
              <Link href={`/agenda/${r.id}`} className="min-w-0 flex-1 rounded-xl border border-borda bg-superficie px-3.5 py-3">
                <span className="block font-titulo text-xs font-medium tracking-[0.06em] text-mutado">{dataCurta(r.inicio)}</span>
                <span className="my-0.5 block font-titulo text-[13px] font-medium">{r.titulo}</span>
                <span className="flex justify-between text-xs text-mutado">
                  <span>{[formatarHora(r.inicio), r.local].filter(Boolean).join(" · ")}</span>
                  <span>Ata: em breve</span>
                </span>
              </Link>
            </li>
          ))}

          {futuras.map((r, i) => (
            <li key={r.id} id={i === 0 ? "proxima" : undefined} className="relative flex scroll-mt-4 items-start gap-3.5">
              <Marca tipo={i === 0 ? "proxima" : "futura"} />
              <div className="min-w-0 flex-1">
                <p className="rotulo mb-1.5 text-reuniao">
                  {i === 0 ? "Próxima · " : ""}
                  {dataCurta(r.inicio)}
                </p>
                <CartaoEvento
                  evento={r}
                  extra={
                    i === 0 && respostas ? (
                      <div aria-label="Respostas" className="mt-3 grid grid-cols-3 gap-2 text-center">
                        <Contagem n={respostas.vou} rotulo="vão" cor="text-pessoal" />
                        <Contagem n={respostas.talvez} rotulo="talvez" cor="text-cib" />
                        <Contagem n={respostas.nao_vou} rotulo="não vão" cor="text-eco" />
                      </div>
                    ) : null
                  }
                />
              </div>
            </li>
          ))}
        </ol>
      </section>

      <Link
        href="/agenda/novo"
        aria-label="Nova reunião"
        className="fixed right-[max(1.25rem,calc(50%-14rem+1.25rem))] bottom-[calc(6.25rem+env(safe-area-inset-bottom))] z-10 flex size-14 items-center justify-center rounded-full bg-roxo font-titulo text-[22px] leading-none font-medium shadow-[0_8px_24px_rgba(102,0,144,0.45)]"
      >
        +
      </Link>

      {futuras.length && passadas.length ? <RolarAte id="proxima" /> : null}
    </div>
  );
}

const dataCurta = (iso: string) => {
  const d = partesDaData(iso);
  return `${d.dia} ${d.mes}`;
};

function Marca({ tipo }: { tipo: "passada" | "proxima" | "futura" }) {
  const classe =
    tipo === "proxima"
      ? "mt-1.5 size-3.5 bg-reuniao shadow-[0_0_0_5px_color-mix(in_srgb,var(--cor-reuniao)_22%,transparent)]"
      : tipo === "futura"
        ? "mt-1 size-3 border-2 border-reuniao bg-fundo"
        : "mt-1 size-3 border-2 border-mutado bg-borda";
  return (
    <span aria-hidden="true" className="relative flex w-3.5 shrink-0 justify-center">
      <span className={`rounded-full ${classe}`} />
    </span>
  );
}

function Contagem({ n, rotulo, cor }: { n: number; rotulo: string; cor: string }) {
  return (
    <div className="rounded-[10px] bg-elevado px-1 py-2">
      <span className={`block font-titulo text-base leading-none font-semibold ${cor}`}>{n}</span>
      <span className="mt-1 block text-[10px] text-mutado">{rotulo}</span>
    </div>
  );
}
