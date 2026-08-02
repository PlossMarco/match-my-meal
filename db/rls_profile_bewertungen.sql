-- RLS fuer die vier Tabellen, die der Anon-Key am 02.08.2026 noch lesen konnte:
-- profiles, ratings, recipe_comments, recipe_scores.
--
-- Gleiches Muster wie rls_rezept_tabellen.sql: lesen darf jeder Angemeldete,
-- schreiben nur die eigenen Zeilen. Alte Policies fuer Rolle "public" werden
-- mit weggeraeumt - stehen sie noch, bringt die neue Policy nichts (ODER-Regel).
--
-- Vorher ansehen, welche Alt-Policies es ueberhaupt gibt:
--   select tablename, policyname, cmd, roles, qual from pg_policies
--   where schemaname = 'public'
--     and tablename in ('profiles','ratings','recipe_comments')
--   order by tablename, policyname;
-- Faellt dort ein Name auf, der unten nicht gedroppt wird: ergaenzen.

begin;

-- ---------------------------------------------------------------------------
-- profiles
-- Lesen muessen alle Angemeldeten: Kommentar-Autoren (useComments.ts:30),
-- Gruppenmitglieder (useGroups.ts:42), Ranking (useUserRanking.ts:55).
-- Schreiben nur die eigene Zeile - LoginScreen.tsx:57 legt sie bei der
-- Registrierung an, useProfile.ts:44 benennt sie um.
--
-- ACHTUNG: der Insert bei der Registrierung braucht eine Session. Solange in
-- Supabase die E-Mail-Bestaetigung aus ist, gibt signUp die Session sofort
-- zurueck und das passt. Wird die Bestaetigung spaeter eingeschaltet, laeuft
-- der Insert als anon und wird ab hier abgelehnt - dann gehoert das Anlegen
-- des Profils in einen Trigger auf auth.users.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;

drop policy if exists "Profile sind öffentlich lesbar" on public.profiles;
drop policy if exists "Jeder kann Profile lesen"       on public.profiles;
drop policy if exists profiles_select                  on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (true);

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()));

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Kein delete: das Loeschen laeuft ueber die Funktion delete_own_account
-- (siehe NOTES.md Abschnitt C, aktuell defekt).

-- ---------------------------------------------------------------------------
-- ratings
-- useRating.ts:51 macht ein upsert -> braucht insert UND update.
-- Lesen alle, sonst laesst sich kein Durchschnitt bilden.
-- ---------------------------------------------------------------------------
alter table public.ratings enable row level security;

drop policy if exists "Bewertungen sind öffentlich lesbar" on public.ratings;
drop policy if exists ratings_select                       on public.ratings;
create policy ratings_select on public.ratings
  for select to authenticated
  using (true);

drop policy if exists ratings_write_own on public.ratings;
create policy ratings_write_own on public.ratings
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- recipe_comments
-- Lesen alle Angemeldeten, schreiben und loeschen nur der Verfasser
-- (useComments.ts:53 und :61).
--
-- Hinweis: damit kann niemand fremde Kommentare entfernen. Fuer Moderation
-- ueber comment_reports braucht es spaeter eine eigene Rolle oder eine
-- security-definer-Funktion - das ist hier bewusst nicht mitgeregelt.
-- ---------------------------------------------------------------------------
alter table public.recipe_comments enable row level security;

drop policy if exists "Kommentare sind öffentlich lesbar" on public.recipe_comments;
drop policy if exists "Jeder kann Kommentare lesen"       on public.recipe_comments;
drop policy if exists recipe_comments_select              on public.recipe_comments;
create policy recipe_comments_select on public.recipe_comments
  for select to authenticated
  using (true);

drop policy if exists recipe_comments_write_own on public.recipe_comments;
create policy recipe_comments_write_own on public.recipe_comments
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

commit;

-- ---------------------------------------------------------------------------
-- recipe_scores
-- Sieht nach einer View ueber recipes + ratings + swipes aus: 45 Zeilen bei
-- 45 Rezepten, Spalten avg_rating / like_count / swipe_total.
-- Auf eine View laesst sich kein "enable row level security" anwenden. Sie
-- muss stattdessen mit den Rechten des Aufrufers laufen, dann greift die RLS
-- der darunterliegenden Tabellen - und recipes ist ja bereits zu.
--
-- Der Block behandelt beide Faelle, je nachdem was recipe_scores wirklich ist.
-- ---------------------------------------------------------------------------
do $$
declare
  art char;
begin
  select c.relkind into art
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'recipe_scores';

  if art = 'v' then
    execute 'alter view public.recipe_scores set (security_invoker = on)';
    execute 'revoke select on public.recipe_scores from anon';
    raise notice 'recipe_scores ist eine View -> security_invoker gesetzt';

  elsif art = 'm' then
    -- Materialized Views koennen kein RLS und kein security_invoker.
    execute 'revoke select on public.recipe_scores from anon';
    raise notice 'recipe_scores ist eine Materialized View -> nur anon entzogen';

  elsif art = 'r' then
    execute 'alter table public.recipe_scores enable row level security';
    execute 'drop policy if exists recipe_scores_select on public.recipe_scores';
    execute 'create policy recipe_scores_select on public.recipe_scores
               for select to authenticated using (true)';
    raise notice 'recipe_scores ist eine Tabelle -> RLS und Select-Policy gesetzt';

  else
    raise exception 'recipe_scores nicht gefunden oder unerwarteter Typ: %', art;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Danach: keine Zeile mehr mit roles = {public}
-- ---------------------------------------------------------------------------
-- select tablename, policyname, cmd, roles from pg_policies
-- where schemaname = 'public'
--   and tablename in ('profiles','ratings','recipe_comments','recipe_scores')
-- order by tablename, policyname;
--
-- Noch ungeprueft, weil leer und damit von aussen nicht messbar:
-- swipes, user_preferences, user_recipe_preferences, pantry_items,
-- shopping_list_items, comment_reports, ingredient_requests,
-- ingredient_alternatives, groups, group_members, group_preferences,
-- group_swipes. Die brauchen denselben Blick in pg_policies.
