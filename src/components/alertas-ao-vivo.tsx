"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { criarClienteNavegador } from "@/lib/supabase/cliente";

/** Acende as bolinhas de Alerta e Mensagens sem recarregar quando chega alerta novo. */
export function AlertasAoVivo({ usuario }: { usuario: string }) {
  const router = useRouter();
  useEffect(() => {
    const supabase = criarClienteNavegador();
    const canal = supabase
      .channel(`alertas-${usuario}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "alertas", filter: `usuario_id=eq.${usuario}` }, () => router.refresh())
      .subscribe();
    return () => {
      void supabase.removeChannel(canal);
    };
  }, [usuario, router]);
  return null;
}
