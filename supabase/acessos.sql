-- Ofertas em Vídeo — liberação de acesso pela compra (SyncPay). Já aplicado no projeto.
create table if not exists public.acessos (
  email text primary key check (email = lower(btrim(email))),
  status text not null default 'ativo' check (status in ('ativo', 'bloqueado')),
  origem text not null default 'syncpay',
  transacao_id text,
  produto text,
  observacao text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
alter table public.acessos enable row level security;
grant select, insert, update, delete on table public.acessos to service_role;
revoke all on table public.acessos from anon, authenticated;

create schema if not exists private;
revoke all on schema private from anon, authenticated;
create table if not exists private.syncpay_config (
  id int primary key default 1 check (id = 1),
  webhook_id text, webhook_secret text, setup_code text,
  produtos_permitidos text[], produtos_disponiveis jsonb,
  atualizado_em timestamptz not null default now()
);
insert into private.syncpay_config (id) values (1) on conflict do nothing;
create table if not exists private.syncpay_eventos (
  event_id text primary key, evento text, status text, email text, produtos text[], resultado text,
  recebido_em timestamptz not null default now()
);

create or replace function public.meu_acesso() returns json language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'email', lower(btrim(auth.jwt() ->> 'email')),
    'ativo', coalesce((select a.status = 'ativo' from public.acessos a where a.email = lower(btrim(auth.jwt() ->> 'email'))), false));
$$;
revoke all on function public.meu_acesso() from public, anon;
grant execute on function public.meu_acesso() to authenticated;
-- (funções syncpay_config_get/set e syncpay_registrar_evento: ver migração "acessos_syncpay" no Supabase)

-- Limite diário de vídeos (padrão 3 por dia, horário de Brasília). Já aplicado no projeto.
-- Tabela videos_gerados (1 linha por vídeo iniciado) e funções: meu_uso(), iniciar_video(),
-- usar_tts(video), tts_ok(video), devolver_video(video). Ver migrações "limite_diario_*" no Supabase.
-- Mudar o limite de um cliente: update public.acessos set limite_diario = 5 where email = 'cliente@email.com';
