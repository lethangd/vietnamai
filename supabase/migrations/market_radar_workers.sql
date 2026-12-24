create table if not exists public.market_radar_workers (
  id uuid primary key default gen_random_uuid(),
  owner_email text not null,
  name text not null,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz,
  revoked_at timestamptz,
  accounts jsonb not null default '[]'::jsonb check (jsonb_typeof(accounts) = 'array')
);

alter table public.market_radar_workers enable row level security;
revoke all on table public.market_radar_workers from public, anon, authenticated;
grant select, insert, update, delete on table public.market_radar_workers to service_role;

alter table public.market_radar_jobs add column if not exists worker_id uuid references public.market_radar_workers(id);
drop index if exists public.market_radar_one_active_job;
create unique index if not exists market_radar_one_legacy_job
  on public.market_radar_jobs ((true)) where worker_id is null and state in ('queued', 'running');
create unique index if not exists market_radar_one_job_per_worker
  on public.market_radar_jobs (worker_id) where worker_id is not null and state in ('queued', 'running');
