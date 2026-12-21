"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import { IconeMensagem } from "@/components/icones";
import { criarClienteNavegador } from "@/lib/supabase/cliente";

type Contagem = { alertas: number; mensagens: number };

const Contexto = createContext<Contagem>({ alertas: 0, mensagens: 0 });

/** Quantos alertas e conversas não lidas a pessoa tem. Usado pelas bolinhas rosa. */
export const useNaoLidos = () => useContext(Contexto);

/** Põe o total no ícone do app e guarda para o service worker continuar a conta (ver public/sw.js). */
async function mostrarNoIcone(total: number) {
  if (!("setAppBadge" in navigator)) return;
  if ("caches" in window) {
    const cache = await caches.open("contador-avisos");
    await cache.put("/contador-avisos", new Response(String(total)));
  }
  await (total ? navigator.setAppBadge(total) : navigator.clearAppBadge());
}

/**
 * Mantém as bolinhas rosa certas sem recarregar a página.
 *
 * O layout não é refeito quando a pessoa troca de tela, então a contagem vem do navegador:
 * na abertura, a cada troca de tela, quando o app volta para a frente, quando chega
 * alerta ou mensagem (tempo real) e, por garantia, a cada 30 segundos.
 * Tudo calculado na hora, pela RLS, nunca gravado.
 */
export function NaoLidos({ usuario, inicial, children }: { usuario: string; inicial: Contagem; children: ReactNode }) {
  const [contagem, setContagem] = useState(inicial);
  const caminho = usePathname();

  const atualizar = useCallback(async () => {
    const supabase = criarClienteNavegador();
    const [a, m] = await Promise.all([
      supabase.from("alertas").select("id", { count: "exact", head: true }).is("lido_em", null),
      supabase.from("minhas_conversas").select("id", { count: "exact", head: true }).gt("nao_lidas", 0),
    ]);
    if (a.error || m.error) return;
    setContagem({ alertas: a.count ?? 0, mensagens: m.count ?? 0 });
  }, []);

  // Número no ícone: os alertas não lidos (mensagem nova também vira alerta, então somar
  // as conversas contaria duas vezes). Se o aparelho não deixar, segue sem.
  useEffect(() => {
    mostrarNoIcone(contagem.alertas).catch(() => {});
  }, [contagem]);

  // Troca de tela: abrir a conversa ou o alerta apaga a bolinha. Espera a página marcar como lido.
  useEffect(() => {
    const t = setTimeout(atualizar, 800);
    return () => clearTimeout(t);
  }, [caminho, atualizar]);

  useEffect(() => {
    const supabase = criarClienteNavegador();
    const canal = supabase
      .channel(`nao-lidos-${usuario}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "alertas", filter: `usuario_id=eq.${usuario}` }, () => void atualizar())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "mensagens" }, () => void atualizar())
      .subscribe();
    const aoVoltar = () => document.visibilityState === "visible" && void atualizar();
    document.addEventListener("visibilitychange", aoVoltar);
    const relogio = setInterval(() => document.visibilityState === "visible" && void atualizar(), 30_000);
    return () => {
      clearInterval(relogio);
      document.removeEventListener("visibilitychange", aoVoltar);
      void supabase.removeChannel(canal);
    };
  }, [usuario, atualizar]);

  return <Contexto.Provider value={contagem}>{children}</Contexto.Provider>;
}

/** Ponto rosa da marca sobre um ícone. */
export function PontoRosa({ className = "top-2 right-2", anel = "ring-linha" }: { className?: string; anel?: string }) {
  return <span aria-hidden="true" className={`absolute size-2.5 rounded-full bg-[#F87D73] ring-2 ${anel} ${className}`} />;
}

/** Botão de Mensagens do cabeçalho, com a bolinha quando há conversa não lida. */
export function BotaoMensagens() {
  const { mensagens } = useNaoLidos();
  return (
    <Link
      href="/mensagens"
      aria-label={mensagens ? "Mensagens, há mensagens não lidas" : "Mensagens"}
      className="relative flex size-[46px] items-center justify-center rounded-full border border-borda bg-superficie"
    >
      <IconeMensagem />
      {mensagens ? <PontoRosa /> : null}
    </Link>
  );
}
