import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { AvisosApp } from "./avisos";
import { CartaoEvento } from "@/components/cartao-evento";
import { CartaoNoticia } from "@/components/cartao-noticia";
import { varCor, type CorTipo } from "@/lib/cores";
import { CAMPOS_AGENDA, chaveMes, inicioDoMes, nomeDoMes, somarMes, type ItemAgenda } from "@/lib/eventos";
import { CAMPOS_NOTICIA, type Noticia } from "@/lib/noticias";
import { carregarSessao } from "@/lib/sessao";
import { criarClienteSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Início" };

const ATALHOS: { numero: string; rotulo: string; href: string; cor: CorTipo }[] = [
  { numero: "01", rotulo: "Agenda", href: "/agenda", cor: "reuniao" },
  { numero: "02", rotulo: "Reuniões", href: "/reunioes", cor: "eco" },
  { numero: "03", rotulo: "Embaixadores", href: "/embaixadores", cor: "conecta" },
  { numero: "04", rotulo: "Biblioteca", href: "/biblioteca", cor: "pessoal" },
];

const SEMANA_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Início no estilo aprovado: frase da semana, próximo evento, 3 números, atalhos,
 * notícia mais recente, o ano em uma linha e os próximos eventos.
 * Tudo calculado na hora (nada disso é gravado no banco).
 */
export default async function Inicio() {
  const sessao = await carregarSessao();
  const nome = sessao?.nome ?? "Embaixador";
  const primeiroNome = nome.split(" ")[0];
  const agora = new Date();
  const mesAtual = chaveMes(agora.toISOString());
  const meses = Array.from({ length: 6 }, (_, i) => somarMes(mesAtual, i));

  const supabase = await criarClienteSupabase();
  const [
    { data: proximos },
    { data: abertos },
    { data: noticias },
    { count: naSemana },
    { data: doAno },
    { data: checkins },
    { count: tarefas },
  ] = await Promise.all([
    supabase
      .from("agenda")
      .select(CAMPOS_AGENDA)
      .eq("na_minha", true)
      .gte("inicio", agora.toISOString())
      .order("inicio")
      .limit(1)
      .returns<ItemAgenda[]>(),
    supabase
      .from("agenda")
      .select(CAMPOS_AGENDA)
      .neq("alcance", "pessoal")
      .eq("tipo", "evento")
      .gte("inicio", agora.toISOString())
      .order("inicio")
      .limit(3)
      .returns<ItemAgenda[]>(),
    // A notícia mais recente que a pessoa pode ver (a RLS filtra gerais e dos grupos dela).
    supabase.from("publicacoes").select(CAMPOS_NOTICIA).order("criado_em", { ascending: false }).limit(1).returns<Noticia[]>(),
    // Frase da semana: compromissos da Minha agenda nos próximos 7 dias.
    supabase
      .from("agenda")
      .select("id", { count: "exact", head: true })
      .eq("na_minha", true)
      .gte("inicio", agora.toISOString())
      .lt("inicio", new Date(agora.getTime() + SEMANA_MS).toISOString()),
    // O ano em uma linha: tudo o que a pessoa vê nos próximos 6 meses.
    supabase
      .from("agenda")
      .select("inicio, na_minha")
      .gte("inicio", inicioDoMes(meses[0]))
      .lt("inicio", inicioDoMes(somarMes(mesAtual, 6)))
      .limit(2000),
    // Presença em reuniões: check-ins da própria pessoa (a RLS só mostra os dela).
    supabase
      .from("presencas")
      .select("checkin, eventos!inner(tipo)")
      .eq("usuario_id", sessao?.usuario ?? "")
      .not("checkin", "is", null)
      .eq("eventos.tipo", "reuniao")
      .returns<{ checkin: string }[]>(),
    supabase
      .from("tarefas_responsaveis")
      .select("tarefa_id", { count: "exact", head: true })
      .eq("usuario_id", sessao?.usuario ?? "")
      .is("concluida_em", null),
  ]);
  const proximo = proximos?.[0];

  const porMes = new Map<string, number>();
  for (const e of doAno ?? []) porMes.set(chaveMes(e.inicio), (porMes.get(chaveMes(e.inicio)) ?? 0) + 1);
  const maisCheio = Math.max(0, ...porMes.values());
  const noMes = (doAno ?? []).filter((e) => e.na_minha && chaveMes(e.inicio) === mesAtual && e.inicio >= agora.toISOString()).length;

  const presenca = checkins?.length ? Math.round((100 * checkins.filter((c) => c.checkin === "presente").length) / checkins.length) : null;

  const grupo = sessao?.grupos[0];
  const papel = sessao?.ehAdmin ? "Admin" : grupo?.papel === "coordenador" ? "Coordenador" : "Embaixador";
  const contexto = grupo ? `${papel} · ${grupo.nome}${sessao!.grupos.length > 1 ? ` +${sessao!.grupos.length - 1}` : ""}` : papel;
  const semana = naSemana ?? 0;
  const frase =
    semana === 0 ? "Sua semana está livre por enquanto." : `Sua semana tem ${semana} ${semana === 1 ? "encontro" : "encontros"}.`;

  return (
    // Computador: duas colunas (você e o que vem pela frente). Celular e tablet: uma coluna.
    <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-2">
      <div>
        <section className="px-5 pt-[22px] pb-2">
          <p className="rotulo mb-2 text-rotulo">{contexto}</p>
          <h1 className="text-[22px] leading-[1.18] tracking-[-0.02em]">
            Olá, {primeiroNome}. {frase}
          </h1>
        </section>

        <AvisosApp />

        <section aria-label="Próximo evento" className="px-5 pt-[18px]">
          {proximo ? (
            <CartaoEvento evento={proximo} destaque />
          ) : (
            <div className="rounded-[14px] border border-t-4 border-borda border-t-reuniao bg-superficie p-[18px]">
              <p className="rotulo mb-2 text-reuniao">Próximo evento</p>
              <p className="text-sm text-mutado">Nada agendado por enquanto. Quando houver reunião ou evento, ele aparece aqui.</p>
            </div>
          )}
        </section>

        <section aria-label="Seus números" className="grid grid-cols-3 gap-2.5 px-5 pt-3.5">
          <Numero valor={presenca === null ? "-" : `${presenca}%`} legenda="presença em reuniões" cor="pessoal" href="/reunioes" />
          <Numero valor={String(tarefas ?? 0)} legenda={tarefas === 1 ? "tarefa aberta" : "tarefas abertas"} cor="eco" href="/tarefas" />
          <Numero valor={String(noMes)} legenda={`na agenda em ${nomeDoMes(mesAtual).toLowerCase()}`} cor="conecta" href="/agenda" />
        </section>

        <Bloco titulo="Atalhos">
          <nav aria-label="Atalhos" className="grid grid-cols-2 gap-2.5 md:grid-cols-4 lg:grid-cols-2">
            {ATALHOS.map((a) => (
              <Link
                key={a.href}
                href={a.href}
                className="flex items-baseline gap-3 rounded-xl border border-borda bg-superficie p-4 font-titulo text-sm font-medium"
              >
                <span className="text-xs font-semibold" style={{ color: varCor(a.cor) }}>
                  {a.numero}
                </span>
                {a.rotulo}
              </Link>
            ))}
          </nav>
        </Bloco>
      </div>

      <div className="lg:pt-[22px]">
        <Bloco titulo="Notícias" cor="text-eco" acao={noticias?.[0] ? { href: "/noticias", rotulo: "Ver todas" } : undefined}>
          {noticias?.[0] ? (
            <CartaoNoticia noticia={noticias[0]} />
          ) : (
            <p className="rounded-[14px] bg-roxo px-4 py-6 text-sm">As notícias da coordenação aparecem aqui.</p>
          )}
        </Bloco>

        <Bloco titulo="O ano em uma linha" acao={{ href: "/agenda?filtro=todos", rotulo: "Ver agenda" }}>
          <nav aria-label="Próximos meses" className="grid grid-cols-6 gap-1.5">
            {meses.map((mes) => {
              const n = porMes.get(mes) ?? 0;
              const cheio = n > 0 && n === maisCheio;
              return (
                <Link
                  key={mes}
                  href={`/agenda?filtro=todos&mes=${mes}`}
                  aria-label={`${nomeDoMes(mes)}: ${n} ${n === 1 ? "compromisso" : "compromissos"}`}
                  className={`rounded-lg px-0.5 py-2 text-center ${cheio ? "bg-roxo" : "bg-elevado"} ${mes === mesAtual ? "outline-2 outline-offset-2 outline-texto" : ""}`}
                >
                  <span className="block font-titulo text-xs font-medium">{nomeDoMes(mes).slice(0, 3)}</span>
                  <span className={`block text-[10px] ${cheio ? "text-[#e6cdf3]" : "text-mutado"}`}>{n}</span>
                </Link>
              );
            })}
          </nav>
          <h2 className="rotulo mt-4 text-rotulo">Próximos eventos</h2>
          {abertos?.length ? (
            abertos.map((e) => <CartaoEvento key={e.id} evento={e} confirmar={false} />)
          ) : (
            <p className="text-sm text-mutado">Os eventos abertos aparecem aqui.</p>
          )}
        </Bloco>
      </div>
    </div>
  );
}

function Bloco({
  titulo,
  cor = "text-rotulo",
  acao,
  children,
}: {
  titulo: string;
  cor?: string;
  acao?: { href: string; rotulo: string };
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2.5 px-5 pt-6">
      <div className="mb-0.5 flex items-baseline justify-between">
        <h2 className={`rotulo ${cor}`}>{titulo}</h2>
        {acao ? (
          <Link href={acao.href} className="text-xs text-mutado">
            {acao.rotulo}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function Numero({ valor, legenda, cor, href }: { valor: string; legenda: string; cor: CorTipo; href: string }) {
  return (
    <Link href={href} className="rounded-xl border border-borda bg-superficie px-3 py-3.5">
      <span className="block font-titulo text-xl leading-none font-semibold" style={{ color: varCor(cor) }}>
        {valor}
      </span>
      <span className="mt-1.5 block text-xs leading-snug text-mutado">{legenda}</span>
    </Link>
  );
}
