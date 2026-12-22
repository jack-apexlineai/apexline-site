-- Lead ping (20 Dec 2026). Run once on the licence project iyxsehwyvriujaixnwow, with Jack's OK.
-- 1) the leads table (service role only), 2) pg_cron + pg_net, 3) a sweep every minute.
-- Before step 3, put the sweep secret in the vault (same value as the LEAD_SWEEP_SECRET function secret):
--   select vault.create_secret('<the secret>', 'lead_sweep_secret');

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('enquiry', 'booking')),
  is_test boolean not null default false,
  name text not null default '',
  email text not null default '',
  phone text not null default '',
  company text not null default '',
  postcode text not null default '',
  page text not null default '',
  utm jsonb not null default '{}'::jsonb,
  message text not null default '',
  timeline text not null default '',
  budget text not null default '',
  answers jsonb not null default '{}'::jsonb,
  booking_at timestamptz,
  calendly_invitee text unique,
  ip_hash text not null default '',
  ch jsonb,
  pinged_at timestamptz,
  called_at timestamptz,
  reminded_at timestamptz
);
alter table public.leads add column if not exists answers jsonb not null default '{}'::jsonb;
create index if not exists leads_created_idx on public.leads (created_at desc);
create index if not exists leads_ip_idx on public.leads (ip_hash, created_at desc);
create index if not exists leads_uncalled_idx on public.leads (created_at) where called_at is null and reminded_at is null;

-- RLS on, no policies: only the service role (the edge function) can touch it. The anon key sees nothing.
alter table public.leads enable row level security;
revoke all on public.leads from anon, authenticated;

create extension if not exists pg_net;
create extension if not exists pg_cron;

select cron.schedule(
  'lead-ping-sweep',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://iyxsehwyvriujaixnwow.supabase.co/functions/v1/lead-ping/sweep',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-sweep-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'lead_sweep_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $$
);
