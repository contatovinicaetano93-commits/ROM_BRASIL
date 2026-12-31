-- Jornal Rom V1: editoria + visibilidade nas notícias da intranet.
-- Run twice: ADD COLUMN IF NOT EXISTS; drop/add the same checks. Sem UPDATE de can_publish
-- (ensureIntranetSchema reexecuta este arquivo; um UPDATE religaria a flag depois do admin revogar).
-- Wrong branch: só altera intranet_posts. Não apaga posts nem pessoas.
-- RH/gerentes novos ganham can_publish pelo pacote de cargo; quem já existe, o admin marca em Pessoas.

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
