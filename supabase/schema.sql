-- Wishlist database
-- Run this whole file once in Supabase → SQL Editor → New query → Run.
-- It is safe to run again: every statement replaces or skips what already exists.
--
-- What it sets up:
--   1. responses        – one row per submitted survey answer
--   2. security rules   – visitors may ADD answers, but can never read, edit or delete rows
--   3. results_summary  – the only way the public reads data: counts per gender / age / gift
--
-- To look at or export the raw answers, use Supabase → Table Editor → responses
-- (Export → CSV). You are signed in there, so the rules below don't limit you.

-- 1. Table -----------------------------------------------------------------
create table if not exists public.responses (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  gender     text not null check (gender in ('male', 'female', 'other', 'undisclosed')),
  age        int  not null check (age between 1 and 120),
  gift       text not null check (gift ~ '^[a-z_]{1,40}$')
);

comment on table  public.responses        is 'Wishlist survey answers. One row per submission. No personal data.';
comment on column public.responses.gender is 'male | female | other | undisclosed';
comment on column public.responses.gift   is 'Gift id from js/gifts.js, e.g. gadgets, books';

create index if not exists responses_created_at_idx on public.responses (created_at);

-- 2. Security --------------------------------------------------------------
alter table public.responses enable row level security;

-- Anonymous visitors (the website) may only insert.
revoke all on public.responses from anon, authenticated;
grant insert (gender, age, gift) on public.responses to anon, authenticated;

drop policy if exists "Anyone can submit a response" on public.responses;
create policy "Anyone can submit a response"
  on public.responses for insert
  to anon, authenticated
  with check (true);

-- Remove the older public-read policy if an earlier version of this file was run.
drop policy if exists "Anyone can read responses" on public.responses;

-- 3. Results ---------------------------------------------------------------
-- Aggregated counts only. Runs with the owner's rights so it can read the table,
-- but it can only ever return these four columns.
create or replace function public.results_summary()
returns table (gender text, age int, gift text, n bigint)
language sql
stable
security definer
set search_path = public
as $$
  select r.gender, r.age, r.gift, count(*)::bigint as n
  from public.responses r
  group by r.gender, r.age, r.gift
  order by r.gender, r.age, r.gift;
$$;

revoke all on function public.results_summary() from public;
grant execute on function public.results_summary() to anon, authenticated;
