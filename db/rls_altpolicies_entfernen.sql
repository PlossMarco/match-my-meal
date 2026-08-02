-- Nach rls_rezept_tabellen.sql ausfuehren.
--
-- Die alten Policies laufen auf Rolle "public" - die schliesst anon ein.
-- Policies werden mit ODER verknuepft: solange eine davon "true" fuer select
-- erlaubt, aendern die neuen, engeren Policies nichts. Deshalb liest der
-- Anon-Key aus der .env aktuell weiterhin alle Rezepte und Schritte.
--
-- Was hier wegfaellt:
--   3x "... oeffentlich lesbar" / "Jeder kann ... lesen"  -> das Leck
--   5x eigene-Zeilen-Regeln fuer public                   -> redundant, die
--      neuen recipes_*_own bzw. *_write_own_recipe decken dasselbe ab, nur
--      auf authenticated eingeschraenkt
--
-- Voraussetzung: die App meldet Nutzer immer an, bevor sie Rezepte laedt.
-- Ein ausgeloggter Zustand sieht danach nichts mehr - genau so gewollt.

begin;

drop policy if exists "Rezepte sind öffentlich lesbar"      on public.recipes;
drop policy if exists "User kann eigene Rezepte bearbeiten" on public.recipes;
drop policy if exists "User kann eigene Rezepte erstellen"  on public.recipes;
drop policy if exists "User kann eigene Rezepte löschen"    on public.recipes;

drop policy if exists "Jeder kann Schritte lesen" on public.recipe_steps;
drop policy if exists "Eigene Schritte anlegen"   on public.recipe_steps;
drop policy if exists "Eigene Schritte löschen"   on public.recipe_steps;

drop policy if exists "Utensilien sind öffentlich lesbar" on public.utensils;

commit;

-- Kontrolle: hier darf danach keine Zeile mehr mit roles = {public} stehen.
-- select tablename, policyname, cmd, roles
-- from pg_policies
-- where schemaname = 'public'
--   and tablename in ('recipes','ingredients','recipe_steps','utensils')
-- order by tablename, policyname;
