import type { Metadata } from "next";

import { EmBreve } from "@/components/em-breve";

export const metadata: Metadata = { title: "Mensagens" };

export default function Pagina() {
  return <EmBreve titulo="Mensagens" texto="Conversas com outras pessoas e com os seus grupos." />;
}
