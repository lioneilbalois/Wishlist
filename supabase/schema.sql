-- Run this once in Supabase → SQL Editor.
-- Creates the table for survey answers and lets anonymous visitors
-- add answers and read them (for the results page) — but never edit or delete.

create table if not exists public.responses (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  gender     text not null check (gender in ('male', 'female', 'other', 'undisclosed')),
  age        int  not null check (age between 1 and 120),
  gift       text not null check (gift ~ '^[a-z_]{1,40}$')
);

alter table public.responses enable row level security;

drop policy if exists "Anyone can submit a response" on public.responses;
create policy "Anyone can submit a response"
  on public.responses for insert
  to anon
  with check (true);

drop policy if exists "Anyone can read responses" on public.responses;
create policy "Anyone can read responses"
  on public.responses for select
  to anon
  using (true);
