import type { Metadata } from "next";

import { EmBreve } from "@/components/em-breve";

export const metadata: Metadata = { title: "Reuniões" };

export default function Pagina() {
  return <EmBreve titulo="Reuniões" texto="Linha do tempo que abre na próxima reunião, com as anteriores e o link da ata." />;
}
