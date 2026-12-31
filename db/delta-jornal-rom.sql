-- Jornal Rom V1: editoria + visibilidade nas notícias da intranet.
-- Run twice: ADD COLUMN IF NOT EXISTS; drop/add the same checks; UPDATE só liga can_publish.
-- Wrong branch: só altera intranet_posts e a flag can_publish de RH (flow admin_rh).
-- Não apaga posts nem colaboradores.

alter table intranet_posts add column if not exists editoria text;
alter table intranet_posts add column if not exists visibility text not null default 'interno';

alter table intranet_posts drop constraint if exists intranet_posts_visibility_check;
alter table intranet_posts
  add constraint intranet_posts_visibility_check
  check (visibility in ('interno', 'publico'));

alter table intranet_posts drop constraint if exists intranet_posts_editoria_check;
alter table intranet_posts
  add constraint intranet_posts_editoria_check
  check (
    editoria is null or editoria in (
      'comunicados',
      'aniversarios',
      'boas-vindas',
      'elogios',
      'campanhas',
      'parcerias',
      'drink-do-dia',
      'operacional'
    )
  );

create index if not exists intranet_posts_jornal_idx
  on intranet_posts (kind, visibility, published_at desc);

-- RH já cadastrado passa a publicar o Jornal (admin/MKT já entram pelo papel).
update intranet_employees
set can_publish = true, updated_at = now()
where flow_role = 'admin_rh'
  and can_publish = false;
