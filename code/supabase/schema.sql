-- Schema for version 1. Applied to the Supabase project "homingo" (Mumbai) on 21 Nov 2026.
-- Policies use (select auth.uid()) so Postgres checks the user once per query, not once per row.
-- Server code (API routes) uses the service role key, which bypasses row-level security.
-- The company page (/p/[slug]) reads its pitch on the server, so no public read policy is needed.
-- Create a Storage bucket named "portfolio" in the Supabase dashboard for project images.

-- Students: one row per signed-in student
create table public.students (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  bio text,
  photo_url text,
  year_or_grad text,
  goal text, -- one or more of internship, freelance, job, saved as "freelance,internship" (2 Dec: was a single choice)
  skill_types text[] not null default '{}',
  city text,
  voice_samples text[] not null default '{}',
  daily_limit integer not null default 15,
  created_at timestamptz not null default now(),
  resume jsonb -- Profile > Resume (4 Dec): ranked skills, experience, projects, education. See lib/resume.ts
);

-- Past work shown on company pages
create table public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  title text not null,
  skill_tag text,
  image_url text,
  link text,
  one_line text,
  created_at timestamptz not null default now()
);

-- One row per agent run
create table public.searches (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  skill_type text not null,
  sector text,
  city text,
  count integer not null default 20 check (count between 1 and 20),
  created_at timestamptz not null default now()
);

-- Businesses found; claimed_by enforces one student per company
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  website text unique,
  sector text,
  city text,
  size text,
  crustdata_id text,
  claimed_by uuid references public.students (id) on delete set null,
  created_at timestamptz not null default now()
);

-- The right person at each company
create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text,
  role text,
  email text,
  source text,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

-- Website checks and the quality gate result
create table public.audits (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  search_id uuid references public.searches (id) on delete set null,
  skill_type text not null,
  findings jsonb not null default '[]'::jsonb,
  passed_gate boolean not null default false,
  skip_reason text,
  created_at timestamptz not null default now()
);

-- Pitches: fix, company page and email
create table public.pitches (
  id uuid primary key default gen_random_uuid(),
  audit_id uuid not null references public.audits (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  contact_id uuid references public.contacts (id) on delete set null,
  pitch_type text not null default 'audit' check (pitch_type in ('audit', 'generic')),
  fix_url text,
  fix jsonb, -- step 6: the generated home page (shown at /p/[slug]/preview)
  page_slug text unique,
  email_subject text,
  email_body text,
  personal_line text,
  status text not null default 'draft'
    check (status in ('draft', 'approved', 'sent', 'opened', 'replied', 'declined', 'skipped')),
  approved_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

-- Company page visits
create table public.page_views (
  id uuid primary key default gen_random_uuid(),
  pitch_id uuid not null references public.pitches (id) on delete cascade,
  viewed_at timestamptz not null default now()
);

-- Emails sent and replies received
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  pitch_id uuid not null references public.pitches (id) on delete cascade,
  kind text not null check (kind in ('first', 'followup_1', 'followup_2', 'reply')),
  gmail_id text,
  at timestamptz not null default now(),
  reply_label text check (reply_label in ('positive', 'neutral', 'negative'))
);

-- Skills the student is missing, from the quality gate
create table public.skill_gaps (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  missing_skill text not null,
  company_count integer not null default 0,
  resources jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- Row-level security: each student sees only their own data
alter table public.students enable row level security;
alter table public.portfolio_items enable row level security;
alter table public.searches enable row level security;
alter table public.companies enable row level security;
alter table public.contacts enable row level security;
alter table public.audits enable row level security;
alter table public.pitches enable row level security;
alter table public.page_views enable row level security;
alter table public.messages enable row level security;
alter table public.skill_gaps enable row level security;

create policy "students_own_row" on public.students
  for all using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "portfolio_own_rows" on public.portfolio_items
  for all using (student_id = (select auth.uid())) with check (student_id = (select auth.uid()));

create policy "searches_own_rows" on public.searches
  for all using (student_id = (select auth.uid())) with check (student_id = (select auth.uid()));

create policy "companies_claimed_by_me" on public.companies
  for select using (claimed_by = (select auth.uid()));

create policy "contacts_of_my_companies" on public.contacts
  for select using (
    exists (select 1 from public.companies c where c.id = company_id and c.claimed_by = (select auth.uid()))
  );

create policy "audits_own_rows" on public.audits
  for select using (student_id = (select auth.uid()));

create policy "pitches_own_rows" on public.pitches
  for select using (student_id = (select auth.uid()));

create policy "pitches_update_own" on public.pitches
  for update using (student_id = (select auth.uid())) with check (student_id = (select auth.uid()));

create policy "page_views_of_my_pitches" on public.page_views
  for select using (
    exists (select 1 from public.pitches p where p.id = pitch_id and p.student_id = (select auth.uid()))
  );

create policy "messages_of_my_pitches" on public.messages
  for select using (
    exists (select 1 from public.pitches p where p.id = pitch_id and p.student_id = (select auth.uid()))
  );

create policy "skill_gaps_own_rows" on public.skill_gaps
  for select using (student_id = (select auth.uid()));

-- Helpful indexes
create index on public.audits (student_id);
create index on public.pitches (student_id, status);
create index on public.page_views (pitch_id);
create index on public.messages (pitch_id);
-- Indexes on links between tables (suggested by the Supabase performance check)
create index on public.audits (company_id);
create index on public.audits (search_id);
create index on public.companies (claimed_by);
create index on public.contacts (company_id);
create index on public.pitches (audit_id);
create index on public.pitches (company_id);
create index on public.pitches (contact_id);
create index on public.portfolio_items (student_id);
create index on public.searches (student_id);
create index on public.skill_gaps (student_id);

-- Extra details added 21 Nov (phone numbers, address and Google rating from Google Places,
-- and whether the website opens). The live database had these; this file now does too.
alter table public.contacts add column if not exists phone text;
alter table public.companies add column if not exists address text;
alter table public.companies add column if not exists google_rating numeric;
alter table public.companies add column if not exists google_review_count integer;
alter table public.companies add column if not exists website_status text;

-- Saved replies from paid tools (Olostep, Crustdata, PageSpeed, Google Places),
-- so nothing is fetched twice. Added 22 Nov 2026 (migration add_fetch_cache).
-- No policies: only server code with the secret key can read or write it.
create table public.fetch_cache (
  key text primary key,
  source text not null,
  ok boolean not null default true,
  data jsonb not null,
  fetched_at timestamptz not null default now()
);
alter table public.fetch_cache enable row level security;

-- Delete account (22 Nov): a signed-in student deletes their own account.
-- Deleting the auth user cascades to students and every row that belongs
-- to them; their profile photos are removed too.
create or replace function public.delete_my_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from storage.objects where bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text;
  delete from auth.users where id = (select auth.uid());
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Profile photos (22 Nov): public to read (they show on company pages), and
-- each student can only write inside their own folder (avatars/<user id>/...).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Table access for signed-in students and the server (added 2 Dec).
-- Newer Supabase projects no longer give these automatically, which showed up
-- as "permission denied for table students". Row-level security above still
-- decides WHICH rows each student can see; this only lets them use the tables.
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public grant usage, select on sequences to authenticated, service_role;

-- Opportunity hub (3 Dec, Aarryan approved). Interests drive Unstop matching,
-- and tracked_items holds what a student saved or applied to.
alter table public.students add column if not exists interests text[] not null default '{}';

create table if not exists public.tracked_items (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  source text not null default 'unstop',
  ref text not null, -- "unstop:1841562"
  status text not null default 'saved' check (status in ('saved', 'applied', 'interview', 'offer', 'closed')),
  data jsonb not null, -- a copy of the opportunity as it was when saved
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, ref)
);
alter table public.tracked_items enable row level security;
drop policy if exists "tracked_items_own_rows" on public.tracked_items;
create policy "tracked_items_own_rows" on public.tracked_items
  for all to authenticated
  using (student_id = (select auth.uid())) with check (student_id = (select auth.uid()));
create index if not exists tracked_items_student_idx on public.tracked_items (student_id);
grant select, insert, update, delete on public.tracked_items to authenticated, service_role;

-- Resume uploads (5 Dec, Aarryan approved). Profile > Resume > "Upload your
-- resume (PDF)": the file is kept so Gemini can read it and fill the resume.
-- Private (only the student and the server can read it), PDFs up to 5 MB,
-- and each student can only use their own folder (resumes/<user id>/...).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes', 'resumes', false, 5242880, array['application/pdf'])
on conflict (id) do nothing;

drop policy if exists "resumes_select_own" on storage.objects;
create policy "resumes_select_own" on storage.objects for select to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "resumes_insert_own" on storage.objects;
create policy "resumes_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "resumes_update_own" on storage.objects;
create policy "resumes_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "resumes_delete_own" on storage.objects;
create policy "resumes_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Delete account now also removes uploaded resumes (5 Dec).
create or replace function public.delete_my_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from storage.objects where bucket_id in ('avatars', 'resumes') and (storage.foldername(name))[1] = (select auth.uid())::text;
  delete from auth.users where id = (select auth.uid());
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Project GitHub links (5 Dec, Aarryan approved): each past project can have
-- a live link (link) and a GitHub link. The project picture is one of our own
-- icons, chosen by its skill_tag, so image_url is no longer filled in.
alter table public.portfolio_items add column if not exists github_url text;

-- Notification choices (5 Dec, Aarryan approved): Profile > Settings >
-- Notifications. {"replies": true, "matches": true, "deadlines": true}.
alter table public.students add column if not exists notify jsonb not null default '{"replies": true, "matches": true, "deadlines": true}'::jsonb;
-- Brief2Proof (5 Dec): a joined hackathon or competition keeps its kit here
-- (the brief's text, requirements, team, last check, private team link).
-- Rows without a kit are plain saved or applied listings. Same row-level
-- security as above: each student only sees their own rows.
alter table public.tracked_items add column if not exists kit jsonb;
create index if not exists tracked_items_kit_token_idx on public.tracked_items ((kit->>'token')) where kit is not null;

-- Connect Gmail (5 Dec, Aarryan approved): one row per student who connected
-- their Gmail in Settings, so approved emails go from their own address.
-- The Google sign-in token is stored encrypted (GMAIL_TOKEN_KEY), and there
-- are no policies: only server code with the secret key can read or write it.
create table if not exists public.gmail_accounts (
  student_id uuid primary key references public.students (id) on delete cascade,
  email text not null,
  refresh_token text not null,
  connected_at timestamptz not null default now()
);
alter table public.gmail_accounts enable row level security;

-- Phone alerts (7 Dec, Aarryan said yes): one row per phone or browser that
-- turned on alerts in Settings, and a list of alerts already sent so none
-- repeats. No policies: only server code with the secret key reads or writes.
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  student_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_student_idx on public.push_subscriptions (student_id);
alter table public.push_subscriptions enable row level security;

create table if not exists public.push_sent (
  student_id uuid not null references auth.users (id) on delete cascade,
  tip_id text not null,
  sent_at timestamptz not null default now(),
  primary key (student_id, tip_id)
);
alter table public.push_sent enable row level security;
