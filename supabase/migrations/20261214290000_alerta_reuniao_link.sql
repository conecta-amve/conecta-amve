-- Alerta de reunião nova abre o detalhe do evento (/agenda/<id>), não a lista. Corpo igual ao de 20261214260000, só muda o link.

create or replace function privado.alerta_reuniao_todos()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.tipo = 'reuniao' and new.alcance = 'todos' then
    perform privado.alertar(
      (select array_agg(id) from public.perfis),
      'reuniao', new.id, 'Nova reunião: ' || new.titulo, privado.texto_reuniao(new), '/agenda/' || new.id
    );
  end if;
  return null;
end;
$$;

create or replace function privado.alerta_reuniao_destino()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  e public.eventos;
  pessoas uuid[];
begin
  select * into e from public.eventos where id = new.evento_id;
  if e.tipo <> 'reuniao' then
    return null;
  end if;
  if new.grupo_id is not null then
    select array_agg(usuario_id) into pessoas from public.membros_grupo where grupo_id = new.grupo_id;
  else
    pessoas := array[new.usuario_id];
  end if;
  perform privado.alertar(coalesce(pessoas, '{}'), 'reuniao', e.id, 'Nova reunião: ' || e.titulo, privado.texto_reuniao(e), '/agenda/' || e.id);
  return null;
end;
$$;

update public.alertas set link = '/agenda/' || ref_id where tipo = 'reuniao';
