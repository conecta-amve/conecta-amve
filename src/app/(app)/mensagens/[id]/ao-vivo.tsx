"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { criarClienteNavegador } from "@/lib/supabase/cliente";

/**
 * Atualiza a conversa quando chega mensagem nova (tempo real do Supabase, que respeita a RLS)
 * e quando a pessoa volta para o app. Também rola até a última mensagem.
 */
export function AoVivo({ conversa, total }: { conversa: string; total: number }) {
  const router = useRouter();
  const fim = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fim.current?.scrollIntoView({ block: "end" });
  }, [total]);

  useEffect(() => {
    const supabase = criarClienteNavegador();
    const canal = supabase
      .channel(`conversa-${conversa}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "mensagens", filter: `conversa_id=eq.${conversa}` }, () => router.refresh())
      .subscribe();
    const aoVoltar = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      document.removeEventListener("visibilitychange", aoVoltar);
      void supabase.removeChannel(canal);
    };
  }, [conversa, router]);

  return <div ref={fim} />;
}
