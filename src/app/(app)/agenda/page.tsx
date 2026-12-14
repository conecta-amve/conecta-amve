import type { Metadata } from "next";

import { EmBreve } from "@/components/em-breve";

export const metadata: Metadata = { title: "Agenda" };

export default function Pagina() {
  return <EmBreve titulo="Agenda" texto="Uma agenda só, com filtros Minha, Grupo e Todos. Entra junto com o cadastro de eventos." />;
}
