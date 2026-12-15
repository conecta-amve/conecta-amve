# Modelo de dados

Desenho completo (tabelas, RLS, storage, realtime): https://claude.ai/artifact/2AYPk6DmiEJH9CSs7ZxNKv

## Já existe

| Tabela | O que guarda |
| --- | --- |
| `perfis` | Nome, foto, cidade, empresa, bio, `instagram` e `linkedin` (links https, todos os logados leem), `eh_admin` (muda só por `definir_admin`), `senha_temporaria` (muda só pelo servidor), `ativo` (muda só por `definir_ativo`, e o servidor bloqueia a conta no Auth) |
| `perfis_contato` | E-mail e telefone; só o próprio, quem divide grupo e o Admin leem |
| `grupos` | Nome, cidade, descrição, foto, ativo |
| `membros_grupo` | Pessoa + grupo + papel (coordenador ou embaixador); um coordenador por grupo |
| `convites` | E-mail, nome, papel, grupo, quem convidou, quando foi aceito |
| `eventos` | Tipo (reunião, evento, lembrete), imagem (bucket `eventos`), categorias (Conecta AMVE, CIB, Ecossistema), título, início, local, link, alcance (pessoal, público, todos, grupos, pessoas), quem criou |
| `eventos_destinos` | Para quem o evento vai: uma linha por grupo ou por pessoa |
| `presencas` | Resposta antes (vou, talvez, não vou) e check-in no dia; muda só por `responder_presenca` e `registrar_checkin` |
| `publicacoes` | Notícias: título, texto, capa (bucket `capas`), alcance (todos ou grupos), autor |
| `publicacoes_grupos` | Grupos de uma notícia com alcance `grupos` |
| `tarefas` | Título, descrição, prioridade, entrega, quem criou |
| `tarefas_responsaveis` | Pessoa + tarefa + comentário + concluída em (muda só por `atualizar_minha_tarefa`) |
| `conversas` | Direta (duas pessoas) ou de grupo (uma por grupo, criada junto com o grupo) |
| `conversa_participantes` | As duas pessoas de uma conversa direta (as de grupo usam `membros_grupo`) |
| `mensagens` | Texto, autor (carimbado pelo banco), conversa; Admin não lê conversa direta alheia |
| `leituras` | Até quando cada pessoa leu cada conversa; muda só por `marcar_lida` |
| `alertas` | Aviso de tarefa nova, mensagem nova (um por conversa) e reunião nova; nasce só por gatilho no banco; a pessoa só marca como lido |
| `push_assinaturas` | Aparelhos com notificação ligada; gravada por `salvar_push` |
| view `minhas_conversas` | Conversas da pessoa com título, última mensagem e `nao_lidas` (calculado) |
| função `resumo_grupo` | Reuniões no ano, quantas já aconteceram e presença média (check-in) do grupo; só para quem é do grupo e o Admin |
| função `resumo_respostas` | Quantos responderam Vou, Talvez e Não vou; para quem vê o evento, só números |
| view `agenda` | Eventos que a pessoa vê, com `na_minha` (entra na Minha agenda) e a resposta dela |

## Próximas migrações

1. Atas: `atas` (uma por reunião)
2. Lembretes: `lembretes_enviados` (48h antes da reunião)
3. Conteúdo: `biblioteca_itens` e o bucket `biblioteca`
4. Conquistas: `conquistas`, `conquistas_usuario`
