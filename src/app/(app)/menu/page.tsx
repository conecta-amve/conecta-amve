import type { Metadata } from "next";

import { BotaoSair } from "@/components/botao-sair";
import {
  IconeAgenda,
  IconeAjustes,
  IconeAlerta,
  IconeBiblioteca,
  IconeConquista,
  IconeEquipe,
  IconeInfo,
  IconeMensagem,
  IconeNoticia,
  IconePessoa,
  IconeReunioes,
  IconeTarefa,
} from "@/components/icones";
import { ListaOpcoes, type Opcao } from "@/components/lista-opcoes";
import { carregarSessao } from "@/lib/sessao";

export const metadata: Metadata = { title: "Menu" };

/** Menu: atalhos para as mesmas telas, Equipe para quem cadastra pessoas, e Sair. */
export default async function Menu() {
  const sessao = await carregarSessao();

  const opcoes: Opcao[] = [
    { rotulo: "Meu perfil", href: "/perfil", icone: <IconePessoa /> },
    { rotulo: "Agenda", href: "/agenda", icone: <IconeAgenda className="size-5" /> },
    { rotulo: "Reuniões", href: "/reunioes", icone: <IconeReunioes className="h-5 w-7" /> },
    { rotulo: "Tarefas", href: "/tarefas", icone: <IconeTarefa />, detalhe: "Acompanhar e cadastrar" },
    { rotulo: "Embaixadores", href: "/embaixadores", icone: <IconeEquipe /> },
    { rotulo: "Notícias", href: "/noticias", icone: <IconeNoticia /> },
    { rotulo: "Mensagens", href: "/mensagens", icone: <IconeMensagem className="size-5" /> },
    { rotulo: "Alertas", href: "/alertas", icone: <IconeAlerta className="size-5" /> },
    { rotulo: "Biblioteca", href: "/biblioteca", icone: <IconeBiblioteca className="size-5" /> },
    { rotulo: "Programa 2027", href: "/programa", icone: <IconeConquista />, detalhe: "Objetivos, prioridades e frentes" },
    { rotulo: "Metas 2027", href: "/metas", icone: <IconeConquista />, detalhe: "Onde cada grupo está" },
  ];
  if (sessao?.veEquipe) {
    opcoes.push({
      rotulo: "Gestão",
      href: "/gestao",
      icone: <IconeEquipe />,
      detalhe: sessao.ehAdmin ? "Cadastros do programa" : "Cadastros do seu grupo",
    });
  }
  opcoes.push(
    { rotulo: "Notificações", href: "/notificacoes", icone: <IconeAlerta className="size-5" />, detalhe: "O que chega no celular" },
    { rotulo: "Configurações", href: "/configuracoes", icone: <IconeAjustes />, detalhe: "Tema claro ou escuro" },
    { rotulo: "Enviar sugestão", href: "/sugestoes", icone: <IconeMensagem className="size-5" />, detalhe: "Ideias para melhorar o app" },
    { rotulo: "Sobre o app", href: "/sobre", icone: <IconeInfo />, neutro: true },
  );

  return (
    <>
      <h1 className="px-7 pt-8 pb-2 text-xl font-semibold">Menu</h1>
      <ListaOpcoes rotulo="Menu" opcoes={opcoes} />
      <BotaoSair />
    </>
  );
}
