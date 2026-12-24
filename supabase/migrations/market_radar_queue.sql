create table if not exists public.market_radar_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_email text not null,
  request jsonb not null,
  state text not null default 'queued' check (state in ('queued', 'running', 'done')),
  progress jsonb,
  result jsonb,
  parts integer not null default 0 check (parts >= 0),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create unique index if not exists market_radar_one_active_job
  on public.market_radar_jobs ((true)) where state in ('queued', 'running');

create table if not exists public.market_radar_job_parts (
  job_id uuid not null references public.market_radar_jobs (id) on delete cascade,
  part integer not null check (part >= 0),
  offers jsonb not null check (jsonb_typeof(offers) = 'array'),
  primary key (job_id, part)
);

alter table public.market_radar_jobs enable row level security;
alter table public.market_radar_job_parts enable row level security;
revoke all on table public.market_radar_jobs, public.market_radar_job_parts from public, anon, authenticated;
grant select, insert, update, delete on table public.market_radar_jobs, public.market_radar_job_parts to service_role;
