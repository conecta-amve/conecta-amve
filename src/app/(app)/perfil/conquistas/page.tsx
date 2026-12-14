import type { Metadata } from "next";

import { EmBreve } from "@/components/em-breve";

export const metadata: Metadata = { title: "Minhas conquistas" };

export default function Pagina() {
  return <EmBreve titulo="Minhas conquistas" texto="Presenças e participação viram conquistas." />;
}
