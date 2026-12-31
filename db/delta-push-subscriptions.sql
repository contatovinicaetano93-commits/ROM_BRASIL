-- Assinaturas Web Push por usuário da intranet.
-- Idempotente. Não apaga dados.

create table if not exists push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_key text not null,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists push_subscriptions_endpoint_idx
  on push_subscriptions (endpoint);

create index if not exists push_subscriptions_user_key_idx
  on push_subscriptions (user_key);
