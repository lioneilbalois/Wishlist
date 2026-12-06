-- Wishlist database
-- Run this whole file once in Supabase → SQL Editor → New query → Run.
-- It is safe to run again: every statement replaces or skips what already exists.
--
-- What it sets up:
--   1. responses        – one row per submitted survey answer
--   2. security rules   – visitors may ADD answers, but can never read, edit or delete rows
--   3. results_summary  – the only way the public reads data: counts per gender / age / gift
--   4. results_details  – counts of the optional "which one exactly?" answers (e.g. "iPhone 16")
--   5. wish_suggestions – every named wish per gift, for the survey's suggestions dropdown
--   6. moderation       – a blocked-words list that rejects rude wishes, and a "hidden" switch
--
-- Moderating wishes (Supabase → Table Editor):
--   • blocked_words: add a row to block a word. New wishes containing it are refused, and
--     old ones that contain it disappear from the site straight away.
--   • responses.hidden: tick it on any row to take that wish off the site. The answer still
--     counts in the gift totals; only the typed text is hidden.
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

-- Added later: the optional "which one exactly?" answer, e.g. "Percy Jackson series".
alter table public.responses add column if not exists gift_detail text;
alter table public.responses drop constraint if exists responses_gift_detail_check;
alter table public.responses add constraint responses_gift_detail_check
  check (gift_detail is null or char_length(gift_detail) between 1 and 80);

comment on table  public.responses        is 'Wishlist survey answers. One row per submission. No personal data.';
comment on column public.responses.gender is 'male | female | other | undisclosed';
comment on column public.responses.gift   is 'Gift id from js/gifts.js, e.g. gadgets, books';
comment on column public.responses.gift_detail is 'Optional free text: the exact gift wanted, e.g. iPhone 16';

-- Added later: tick to hide this row's wish text from the site (see "Moderating wishes" above).
alter table public.responses add column if not exists hidden boolean not null default false;
comment on column public.responses.hidden is 'true = wish text hidden from the site. The answer still counts in gift totals.';

create index if not exists responses_created_at_idx on public.responses (created_at);

-- 2. Security --------------------------------------------------------------
alter table public.responses enable row level security;

-- Anonymous visitors (the website) may only insert.
revoke all on public.responses from anon, authenticated;
grant insert (gender, age, gift, gift_detail) on public.responses to anon, authenticated;

drop policy if exists "Anyone can submit a response" on public.responses;
create policy "Anyone can submit a response"
  on public.responses for insert
  to anon, authenticated
  with check (true);

-- Remove the older public-read policy if an earlier version of this file was run.
drop policy if exists "Anyone can read responses" on public.responses;

-- 2b. Moderation -----------------------------------------------------------
-- Words that may not appear in a wish. Private: the website can't read this list.
create table if not exists public.blocked_words (
  word       text primary key,
  created_at timestamptz not null default now()
);
comment on table public.blocked_words is 'Wishes containing any of these words are refused and hidden. Add or delete rows freely.';
alter table public.blocked_words enable row level security;
revoke all on public.blocked_words from anon, authenticated;

-- Starter list (English and Filipino). Words that are also real gift names are left out on
-- purpose, e.g. "dick" (Moby Dick) and "gaga" (Lady Gaga tickets). Re-running this file adds back any of these you
-- deleted; to drop one for good, delete it from this list too.
insert into public.blocked_words (word) values
  ('fuck'), ('shit'), ('bitch'), ('asshole'), ('ass'), ('cock'), ('pussy'), ('cunt'),
  ('bastard'), ('slut'), ('whore'), ('motherfucker'), ('bullshit'), ('wtf'), ('stfu'), ('kys'),
  ('idiot'), ('moron'), ('retard'), ('nigger'), ('nigga'), ('faggot'), ('fag'),
  ('porn'), ('sex'), ('nude'), ('nudes'), ('dildo'), ('penis'), ('vagina'), ('boobs'), ('tits'),
  ('putangina'), ('tangina'), ('puta'), ('gago'), ('tanga'), ('bobo'), ('ulol'),
  ('tarantado'), ('kupal'), ('pakyu'), ('punyeta'), ('kantot'), ('jakol'), ('titi'), ('pekpek'), ('burat')
on conflict (word) do nothing;

-- true if the text contains a blocked word. Before comparing, both sides are lowercased and
-- common look-alike characters are swapped back (0→o 1→i 3→e 4→a 5→s 7→t @→a $→s !→i).
-- A blocked word matches when it is:
--   • a whole word in the text, alone or with a common ending (s, es, er, ers, ing, in, ed, y):
--     "idiot", "you idiots", "fucking";
--   • the whole text once spaces and punctuation are removed: "i d i o t", "I.D.I.O.T";
--   • inside a run of single letters, which is how people spell words out to dodge a filter:
--     "f u c k this", "you s.h.i.t";
--   • inside a longer word, but only for blocked words of 5+ letters ("idiotface"). Short words
--     are not matched inside others, so "class" or "Scunthorpe"-style names aren't blocked.
create or replace function public.is_blocked(t text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  with x as (
    select translate(lower(coalesce(t, '')), '013457@$!', 'oieastasi') as s
  ),
  toks as (
    select u.tok, u.i
    from x, unnest(array_remove(regexp_split_to_array(x.s, '[^[:alnum:]]+'), '')) with ordinality as u(tok, i)
  ),
  -- Consecutive one-letter words joined up: "f u c k this" gives the run "fuck".
  runs as (
    select string_agg(tok, '' order by i) as run
    from (select tok, i, i - row_number() over (order by i) as grp from toks where char_length(tok) = 1) z
    group by grp
    having count(*) >= 2
  ),
  parts as (
    select regexp_replace(x.s, '[^[:alnum:]]', '', 'g') as squashed,
           array(select tok from toks order by i) as tokens,
           array(select run from runs) as runs
    from x
  )
  select exists (
    select 1
    from public.blocked_words b
    cross join parts p
    cross join lateral (
      select regexp_replace(translate(lower(b.word), '013457@$!', 'oieastasi'), '[^[:alnum:]]', '', 'g') as w
    ) bw
    where bw.w <> ''
      and (
        exists (select 1 from unnest(p.tokens) tok where tok ~ ('^' || bw.w || '(s|es|er|ers|ing|in|ed|y)?$'))
        or p.squashed = bw.w
        or exists (select 1 from unnest(p.runs) r where strpos(r, bw.w) > 0)
        or (char_length(bw.w) >= 5 and strpos(p.squashed, bw.w) > 0)
      )
  );
$$;
revoke all on function public.is_blocked(text) from public, anon, authenticated;

-- Refuse a new answer whose wish contains a blocked word. The website sees the error
-- "blocked_wish" and asks the person to reword it.
create or replace function public.reject_blocked_wish()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.gift_detail is not null and public.is_blocked(new.gift_detail) then
    raise exception 'blocked_wish' using errcode = 'check_violation', hint = 'The wish contains a blocked word.';
  end if;
  return new;
end;
$$;
revoke all on function public.reject_blocked_wish() from public, anon, authenticated;

drop trigger if exists responses_reject_blocked on public.responses;
create trigger responses_reject_blocked
  before insert on public.responses
  for each row execute function public.reject_blocked_wish();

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

-- 4. Specific wishes -------------------------------------------------------
-- Counts of the free-text answers per gender / age / gift. Text is matched ignoring case,
-- spaces and punctuation, so "H&M" and "h & m" count as one wish (same rule as
-- normalizeWish in js/gifts.js). Hidden and blocked wishes are left out. Because this text
-- is shown publicly, a wish only appears once at least 2 people named it (keep in step with MIN_MENTIONS in js/data.js), so a one-off rude or
-- personal entry never shows. You can still read every answer in the Table Editor.
create or replace function public.results_details()
returns table (gender text, age int, gift text, detail text, n bigint)
language sql
stable
security definer
set search_path = public
as $$
  with d as (
    select r.gender, r.age, r.gift, btrim(r.gift_detail) as raw,
           regexp_replace(lower(r.gift_detail), '[^[:alnum:]]', '', 'g') as k
    from public.responses r
    where r.gift_detail is not null
      and not r.hidden
      and not public.is_blocked(r.gift_detail)
  ),
  popular as (
    select d.gift, d.k from d where d.k <> '' group by d.gift, d.k having count(*) >= 2
  )
  select d.gender, d.age, d.gift,
         mode() within group (order by d.raw) as detail,
         count(*)::bigint as n
  from d join popular p on p.gift = d.gift and p.k = d.k
  group by d.gender, d.age, d.gift, d.k
  order by n desc;
$$;

revoke all on function public.results_details() from public;
grant execute on function public.results_details() to anon, authenticated;

-- 5. Suggestions -----------------------------------------------------------
-- Every wish already named, per gift, for the survey's "which one exactly?" dropdown, so
-- people pick an existing wish instead of typing it differently. No minimum here: a wish
-- named once is suggested too. Hidden and blocked wishes are left out.
-- Spellings that differ only in case, spaces or punctuation are merged; the most used
-- spelling is shown.
create or replace function public.wish_suggestions()
returns table (gift text, detail text, n bigint)
language sql
stable
security definer
set search_path = public
as $$
  with d as (
    select r.gift, btrim(r.gift_detail) as raw,
           regexp_replace(lower(r.gift_detail), '[^[:alnum:]]', '', 'g') as k
    from public.responses r
    where r.gift_detail is not null
      and not r.hidden
      and not public.is_blocked(r.gift_detail)
  )
  select d.gift, mode() within group (order by d.raw) as detail, count(*)::bigint as n
  from d
  where d.k <> ''
  group by d.gift, d.k
  order by n desc;
$$;

revoke all on function public.wish_suggestions() from public;
grant execute on function public.wish_suggestions() to anon, authenticated;
