import type { Metadata } from "next";

import { EmBreve } from "@/components/em-breve";

export const metadata: Metadata = { title: "Biblioteca" };

export default function Pagina() {
  return <EmBreve titulo="Biblioteca" texto="Materiais do programa para consulta." />;
}
