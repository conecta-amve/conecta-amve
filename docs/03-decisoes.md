# Decisões

| Data | Decisão | Por quê |
| --- | --- | --- |
| 2026-12-14 | PWA primeiro, em app.conectaamve.com.br | Chega a todos sem loja; o domínio principal fica para o site |
| 2026-12-14 | Mesma stack do Meu Placar (Next.js + Supabase + Vercel) | Já conhecida e testada |
| 2026-12-14 | Contas próprias do projeto: organização `conecta-amve` no GitHub e organização "Conecta AMVE" no Supabase (região São Paulo) | O projeto não fica preso à conta de uma pessoa; latência menor para SC |
| 2026-12-14 | Cadastro só por convite. Login por e-mail e senha: Admin ou coordenador cria a conta com senha temporária, a pessoa troca no 1º acesso, e quem esquece pede senha nova ao coordenador | Rede fechada; o login não depende de e-mail chegar (substituiu o código por e-mail no mesmo dia) |
| 2026-12-14 | Notícias abertas entre grupos; atas, mensagens e tarefas só do próprio grupo | Integra o Vale Europeu sem expor o trabalho interno de cada grupo |
| 2026-12-14 | Um coordenador por grupo, travado no banco | Responsável claro por grupo |
| 2026-12-14 | Papel por grupo | A mesma pessoa pode coordenar um grupo e ser embaixadora em outro |
| 2026-12-14 | Remetente dos e-mails: conectaamve@institutogene.org.br | Proposto por Junior; falta o acesso SMTP ou DNS |
| 2026-12-14 | Hospedagem na Vercel Hobby (conta pessoal), repositório público | Custo zero para começar; o código não tem segredos e os dados são protegidos pela RLS. Migrar para o Pro se o app virar oficial do Instituto |
| 2026-12-14 | SMTP pelo Brevo, remetente conectaamve@institutogene.org.br | A Microsoft desliga o SMTP com senha no fim de 2026 |
| 2026-12-23 | Coordenador só gera senha para quem está apenas nos grupos que ele coordena; os demais pedem ao Admin | A senha dá acesso à conta inteira, não só ao grupo |
