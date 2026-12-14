import type { Metadata } from "next";

import { EmBreve } from "@/components/em-breve";

export const metadata: Metadata = { title: "Sobre o app" };

export default function Pagina() {
  return <EmBreve titulo="Sobre o app" texto="App dos Embaixadores do Programa Conecta AMVE, no Vale Europeu." />;
}
