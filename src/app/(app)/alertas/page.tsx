import type { Metadata } from "next";

import { EmBreve } from "@/components/em-breve";

export const metadata: Metadata = { title: "Alertas" };

export default function Pagina() {
  return <EmBreve titulo="Alertas" texto="Convites de reunião, novas mensagens, tarefas e lembretes vão chegar aqui." />;
}
