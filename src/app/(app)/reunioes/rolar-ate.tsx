"use client";

import { useEffect } from "react";

/** Abre a linha do tempo na próxima reunião, deixando as anteriores para cima. */
export function RolarAte({ id }: { id: string }) {
  useEffect(() => {
    document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [id]);
  return null;
}
