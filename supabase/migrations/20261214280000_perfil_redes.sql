-- Instagram e LinkedIn no perfil (links). Públicos para quem está logado, como nome e instituição.
-- Cada um edita o próprio (mesma política de update de perfis).

alter table public.perfis
  add column instagram text check (instagram is null or (length(instagram) <= 200 and instagram ~ '^https://')),
  add column linkedin text check (linkedin is null or (length(linkedin) <= 200 and linkedin ~ '^https://'));

grant update (instagram, linkedin) on public.perfis to authenticated;
