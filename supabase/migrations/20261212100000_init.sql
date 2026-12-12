-- HackStage Brand Copilot — initial schema (owner: P1)
-- Paste the WHOLE file into the Supabase SQL Editor (fresh project, region EU/Frankfurt) and Run.
-- Idempotent: safe to re-run (if not exists / or replace / on conflict / DO-guarded policies).
-- Conventions: snake_case columns, uuid PKs, every tenant table has agency_id.
-- Enums are text + CHECK and mirror src/types/schema.ts (NICHES, CAMPAIGN_STATUSES,
-- OFFER_STATUSES, DELIVERABLE_STATUSES).

-- ============================================================================
-- 0. Extensions
-- ============================================================================
create extension if not exists vector with schema extensions;

-- ============================================================================
-- 1. agencies
-- ============================================================================
create table if not exists public.agencies (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  name          text not null,
  logo_url      text,
  primary_color text not null default '#0EA5E9',
  created_at    timestamptz not null default now()
);

-- ============================================================================
-- 2. creators
-- ============================================================================
create table if not exists public.creators (
  id                 uuid primary key default gen_random_uuid(),
  agency_id          uuid not null references public.agencies (id) on delete cascade,
  handle             text not null,
  full_name          text not null,
  niche              text not null
                     check (niche in ('music', 'comedy', 'gaming_tech', 'fitness_sports', 'beauty_lifestyle', 'food_street')),
  tone               text,
  followers          int not null default 0,
  avg_views          int not null default 0,
  engagement_rate    numeric(6,4) check (engagement_rate >= 0 and engagement_rate <= 1),
  rate_eur           numeric(10,2) not null,
  audience_clusters  text[] not null default '{}',
  bio_summary        text,
  brand_safety_score int check (brand_safety_score >= 0 and brand_safety_score <= 100),
  avatar_url         text,
  embedding          extensions.vector(768),
  created_at         timestamptz not null default now(),
  unique (agency_id, handle)
);

create index if not exists creators_agency_niche_idx on public.creators (agency_id, niche);
create index if not exists creators_embedding_hnsw_idx
  on public.creators using hnsw (embedding extensions.vector_cosine_ops);

-- ============================================================================
-- 3. creator_overlaps  (undirected pair, stored once with a < b)
-- ============================================================================
create table if not exists public.creator_overlaps (
  agency_id    uuid not null references public.agencies (id) on delete cascade,
  creator_a_id uuid not null references public.creators (id) on delete cascade,
  creator_b_id uuid not null references public.creators (id) on delete cascade,
  overlap_pct  numeric(5,4) not null check (overlap_pct >= 0 and overlap_pct <= 1),
  primary key (creator_a_id, creator_b_id),
  check (creator_a_id < creator_b_id)
);

create index if not exists creator_overlaps_agency_id_idx on public.creator_overlaps (agency_id);

-- ============================================================================
-- 4. campaigns
--    status: draft → sent_to_brand → approved_by_brand → sent_to_creators → completed
-- ============================================================================
create table if not exists public.campaigns (
  id                 uuid primary key default gen_random_uuid(),
  agency_id          uuid not null references public.agencies (id) on delete cascade,
  brand_name         text not null,
  brand_url          text,
  budget_eur         numeric(12,2) not null,
  status             text not null default 'draft'
                     check (status in ('draft', 'sent_to_brand', 'approved_by_brand', 'sent_to_creators', 'completed')),
  brief_json         jsonb,
  risk_json          jsonb,
  match_summary_json jsonb,
  pitch_slug         text unique,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists campaigns_agency_id_idx on public.campaigns (agency_id);

-- ============================================================================
-- 5. campaign_creators
-- ============================================================================
create table if not exists public.campaign_creators (
  id                uuid primary key default gen_random_uuid(),
  campaign_id       uuid not null references public.campaigns (id) on delete cascade,
  creator_id        uuid not null references public.creators (id) on delete cascade,
  allocated_fee_eur numeric(10,2),
  unique_reach_est  int,
  concepts_json     jsonb not null default '[]'::jsonb,
  offer_status      text not null default 'pending'
                    check (offer_status in ('pending', 'sent', 'accepted', 'declined')),
  created_at        timestamptz not null default now(),
  unique (campaign_id, creator_id)
);

-- ============================================================================
-- 6. deliverables
-- ============================================================================
create table if not exists public.deliverables (
  id             uuid primary key default gen_random_uuid(),
  campaign_id    uuid not null references public.campaigns (id) on delete cascade,
  creator_id     uuid not null references public.creators (id) on delete cascade,
  video_url      text not null,
  duration_sec   numeric,
  status         text not null default 'uploaded'
                 check (status in ('uploaded', 'ai_checked', 'agency_approved', 'agency_rejected', 'brand_approved', 'revision_requested')),
  audit_json     jsonb,
  brand_feedback text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists deliverables_campaign_id_idx on public.deliverables (campaign_id);

-- ============================================================================
-- 7. updated_at trigger
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace trigger campaigns_set_updated_at
  before update on public.campaigns
  for each row execute function public.set_updated_at();

create or replace trigger deliverables_set_updated_at
  before update on public.deliverables
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 8. RPCs
-- ============================================================================
-- match_creators → P3. Cosine similarity (1 = identical), nearest first.
-- supabase.rpc('match_creators', { p_agency_id, p_query_embedding, p_match_count, p_max_rate })
create or replace function public.match_creators(
  p_agency_id       uuid,
  p_query_embedding extensions.vector(768),
  p_match_count     int default 20,
  p_max_rate        numeric default null
)
returns table (
  id                 uuid,
  handle             text,
  full_name          text,
  niche              text,
  followers          int,
  rate_eur           numeric,
  audience_clusters  text[],
  brand_safety_score int,
  similarity         float
)
language sql
stable
set search_path = public, extensions
as $$
  select
    c.id,
    c.handle,
    c.full_name,
    c.niche,
    c.followers,
    c.rate_eur,
    c.audience_clusters,
    c.brand_safety_score,
    (1 - (c.embedding <=> p_query_embedding))::float as similarity
  from public.creators c
  where c.agency_id = p_agency_id
    and c.embedding is not null
    and (p_max_rate is null or c.rate_eur <= p_max_rate)
  order by c.embedding <=> p_query_embedding
  limit p_match_count;
$$;

-- reset_demo → shell. Wipes runtime state of the 2 demo campaigns, back to 'draft'.
create or replace function public.reset_demo()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  demo_ids constant uuid[] := array[
    'd0000000-0000-4000-8000-000000000001',
    'd0000000-0000-4000-8000-000000000002'
  ]::uuid[];
begin
  delete from public.deliverables      where campaign_id = any (demo_ids);
  delete from public.campaign_creators where campaign_id = any (demo_ids);
  update public.campaigns set status = 'draft' where id = any (demo_ids);
end;
$$;

-- ============================================================================
-- 9. Realtime (campaigns + deliverables, full row images on UPDATE/DELETE)
-- ============================================================================
alter table public.campaigns    replica identity full;
alter table public.deliverables replica identity full;

do $$
declare
  t text;
begin
  -- Nothing to do (and nothing created) when the publication is missing.
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['campaigns', 'deliverables']
    loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
      ) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end
$$;

-- ============================================================================
-- 10. RLS: enabled everywhere, anon/authenticated SELECT only.
--     No write policies — server routes write with the service role key.
-- ============================================================================
do $$
declare
  t text;
begin
  foreach t in array array[
    'agencies', 'creators', 'creator_overlaps', 'campaigns', 'campaign_creators', 'deliverables'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    if not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = t and policyname = 'anon read'
    ) then
      execute format(
        'create policy "anon read" on public.%I for select to anon, authenticated using (true)', t
      );
    end if;
  end loop;
end
$$;

-- Explicit grants: no-ops where Supabase default privileges already cover them,
-- required on projects created without automatic Data API grants.
grant usage on schema public to anon, authenticated, service_role;

grant select on
  public.agencies, public.creators, public.creator_overlaps,
  public.campaigns, public.campaign_creators, public.deliverables
  to anon, authenticated;

grant all on
  public.agencies, public.creators, public.creator_overlaps,
  public.campaigns, public.campaign_creators, public.deliverables
  to service_role;

grant execute on function public.match_creators(uuid, extensions.vector, int, numeric)
  to anon, authenticated, service_role;
-- reset_demo is server-only (called from /api/demo/reset with the service role).
revoke execute on function public.reset_demo() from public, anon, authenticated;
grant execute on function public.reset_demo() to service_role;

-- ============================================================================
-- 11. Storage buckets + policies
--     briefs (pdf, 20 MB) · deliverables-video (mp4/mov, 30 MB) · voiceovers (mp3, 10 MB)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('briefs',             'briefs',             true, 20971520, array['application/pdf']),
  ('deliverables-video', 'deliverables-video', true, 31457280, array['video/mp4', 'video/quicktime']),
  ('voiceovers',         'voiceovers',         true, 10485760, array['audio/mpeg'])
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'hackstage public read'
  ) then
    create policy "hackstage public read" on storage.objects
      for select to public
      using (bucket_id in ('briefs', 'deliverables-video', 'voiceovers'));
  end if;
end
$$;

-- Phone upload demo: the browser uploads straight to the bucket with the anon key.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'hackstage deliverables-video upload'
  ) then
    create policy "hackstage deliverables-video upload" on storage.objects
      for insert to anon, authenticated
      with check (bucket_id = 'deliverables-video');
  end if;
end
$$;

-- ============================================================================
-- 12. Demo agencies (fixed ids — see supabase/seed/data.ts AGENCY_IDS)
-- ============================================================================
insert into public.agencies (id, slug, name, primary_color)
values
  ('11111111-1111-4111-8111-111111111111', 'wave-talent-lab', 'Wave Talent Lab', '#0EA5E9'),
  ('22222222-2222-4222-8222-222222222222', 'nova-records',    'Nova Records',    '#F97316')
on conflict do nothing;
