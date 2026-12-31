-- Tabelle di CaptionBoost. Da eseguire nel SQL Editor di Supabase.
-- Si può rieseguire: non cancella né modifica i dati esistenti.
--
-- La chiave anon (pubblica) non ha accesso: RLS attiva e permessi revocati.
-- Il server accede con SUPABASE_SERVICE_ROLE_KEY.

begin;

-- Le prime tabelle furono create senza virgolette e Postgres ne ha messo i nomi
-- in minuscolo, mentre il codice usa createdAt, userId... Rinomina, dati intatti.
do $$
declare
  col record;
begin
  for col in
    select c.table_name, c.column_name, n.name as new_name
    from information_schema.columns c
    join unnest(array[
      'createdAt', 'updatedAt', 'lastLoginAt', 'subscriptionPlan',
      'subscriptionStatus', 'subscriptionId', 'translatedVideosCount',
      'verificationTokens', 'userId', 'videoId', 'videoTitle', 'videoUrl'
    ]) as n(name) on c.column_name = lower(n.name)
    where c.table_schema = 'public'
      and c.table_name in ('users', 'subtitles', 'feedback')
  loop
    execute format('alter table public.%I rename column %I to %I',
      col.table_name, col.column_name, col.new_name);
  end loop;
end $$;

create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  name text,
  image text,
  "createdAt" timestamptz not null default now(),
  "lastLoginAt" timestamptz,
  "subscriptionPlan" text not null default 'free',
  "subscriptionStatus" text,
  "subscriptionId" text,
  "translatedVideosCount" integer not null default 0,
  "translationsMonth" text,
  "verificationTokens" jsonb not null default '[]'
);

alter table public.users add column if not exists "translationsMonth" text;

-- Accesso API e webhook. Della chiave si salva solo l'hash.
alter table public.users add column if not exists "apiKeyHash" text unique;
alter table public.users add column if not exists "webhookUrl" text;
alter table public.users add column if not exists "webhookSecret" text;

create table if not exists public.subtitles (
  id uuid primary key default gen_random_uuid(),
  "userId" uuid not null references public.users (id) on delete cascade,
  "videoId" text not null,
  "videoTitle" text not null default '',
  "videoUrl" text not null default '',
  language text not null default 'it',
  lines jsonb not null default '[]',
  thumbnail text not null default '',
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

-- Spazi di lavoro del piano Pro: un proprietario, i membri e il registro delle azioni.
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  "ownerId" uuid not null unique references public.users (id) on delete cascade,
  name text not null,
  "brandColor" text,
  "brandLogo" text, -- immagine "data:image/..."
  "extraSeats" integer not null default 0 check ("extraSeats" >= 0),
  "createdAt" timestamptz not null default now()
);

create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  "workspaceId" uuid not null references public.workspaces (id) on delete cascade,
  email text not null,
  "userId" uuid unique references public.users (id) on delete cascade, -- vuoto: invito in attesa
  role text not null check (role in ('owner', 'admin', 'member', 'viewer')),
  "createdAt" timestamptz not null default now(),
  unique ("workspaceId", email)
);

create index if not exists workspace_members_email_idx on public.workspace_members (email);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  "workspaceId" uuid not null references public.workspaces (id) on delete cascade,
  actor text not null, -- email al momento dell'azione
  action text not null,
  details jsonb not null default '{}',
  "createdAt" timestamptz not null default now()
);

create index if not exists audit_logs_workspace_idx on public.audit_logs ("workspaceId", id desc);

alter table public.subtitles add column if not exists "workspaceId" uuid
  references public.workspaces (id) on delete set null;
alter table public.subtitles add column if not exists "shareToken" text unique;

create index if not exists subtitles_workspace_idx on public.subtitles ("workspaceId");

create index if not exists subtitles_user_video_idx
  on public.subtitles ("userId", "videoId", language);

-- Collegamento con AgentCloud nei due sensi, una riga per utente.
create table if not exists public.agentcloud_links (
  "userId" uuid primary key references public.users (id) on delete cascade,
  "keyEncrypted" text, -- CaptionBoost -> AgentCloud: chiave dell'utente, cifrata
  "accountEmail" text,
  "grantId" uuid -- AgentCloud -> CaptionBoost: tolto questo id, i token emessi non valgono più
);

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  "userId" text not null, -- id utente oppure 'anonymous'
  type text not null default 'general',
  message text not null,
  rating smallint check (rating between 1 and 5),
  "createdAt" timestamptz not null default now()
);

create table if not exists public.inbound_emails (
  id uuid primary key default gen_random_uuid(),
  "from" text,
  "to" text,
  subject text,
  text_body text,
  html_body text,
  message_id text,
  created_at timestamptz not null default now()
);

alter table public.users enable row level security;
alter table public.subtitles enable row level security;
alter table public.feedback enable row level security;
alter table public.inbound_emails enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.audit_logs enable row level security;
alter table public.agentcloud_links enable row level security;

revoke all
  on public.users, public.subtitles, public.feedback, public.inbound_emails,
    public.workspaces, public.workspace_members, public.audit_logs, public.agentcloud_links
  from anon, authenticated;

grant select, insert, update, delete
  on public.users, public.subtitles, public.feedback, public.inbound_emails,
    public.workspaces, public.workspace_members, public.agentcloud_links
  to service_role;

-- Il registro si può solo leggere e aggiungere, nemmeno il server lo modifica
revoke all on public.audit_logs from service_role;
grant select, insert on public.audit_logs to service_role;

commit;

notify pgrst, 'reload schema';
