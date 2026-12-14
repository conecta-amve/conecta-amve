import type { Metadata } from "next";

import { EmBreve } from "@/components/em-breve";

export const metadata: Metadata = { title: "Meus dados" };

export default function Pagina() {
  return <EmBreve titulo="Meus dados" texto="Nome, foto, e-mail e telefone. Contato só aparece para quem divide grupo com você." />;
}
