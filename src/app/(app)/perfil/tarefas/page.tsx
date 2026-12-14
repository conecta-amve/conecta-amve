import type { Metadata } from "next";

import { EmBreve } from "@/components/em-breve";

export const metadata: Metadata = { title: "Minhas tarefas" };

export default function Pagina() {
  return <EmBreve titulo="Minhas tarefas" texto="Tarefas que a coordenação passar para você." />;
}
