# Modelo de dados

Desenho completo (tabelas, RLS, storage, realtime): https://claude.ai/artifact/2AYPk6DmiEJH9CSs7ZxNKv

## Já existe

| Tabela | O que guarda |
| --- | --- |
| `perfis` | Nome, foto, cidade, empresa, bio, `eh_admin` (muda só por `definir_admin`), `senha_temporaria` (muda só pelo servidor) |
| `perfis_contato` | E-mail e telefone; só o próprio, quem divide grupo e o Admin leem |
| `grupos` | Nome, cidade, descrição, foto, ativo |
| `membros_grupo` | Pessoa + grupo + papel (coordenador ou embaixador); um coordenador por grupo |
| `convites` | E-mail, nome, papel, grupo, quem convidou, quando foi aceito |

## Próximas migrações

1. Agenda e reuniões: `eventos`, `eventos_destinos`, `atas`, `presencas`
2. Mensagens e alertas: `conversas`, `conversa_participantes`, `mensagens`, `alertas`, `push_assinaturas`, `lembretes_enviados`
3. Conteúdo: `publicacoes`, `biblioteca_itens` e os buckets do Storage
4. Tarefas e conquistas: `tarefas`, `tarefas_responsaveis`, `conquistas`, `conquistas_usuario`
