-- RLS fuer die Rezept-Inhaltstabellen: recipes, ingredients, recipe_steps, utensils
-- Stand 01.08.2026. Im Supabase SQL Editor ausfuehren.
--
-- Reihenfolge zum Import: egal. Der SQL Editor laeuft als Rolle "postgres" und
-- umgeht RLS (solange kein "force row level security" gesetzt ist). Das
-- Import-SQL funktioniert also vorher wie nachher.
--
-- WICHTIG: "enable row level security" ohne Policies sperrt die Tabelle komplett
-- zu - fuer die App waere sie dann leer. Deshalb steht beides hier in einer
-- Transaktion. Nicht nur den ersten Teil ausfuehren.
--
-- Mehrfaches Ausfuehren ist unproblematisch: jede Policy wird vorher gedroppt.

-- ---------------------------------------------------------------------------
-- Vorher pruefen: welche Tabellen haben RLS an, und wie viele Policies?
-- ---------------------------------------------------------------------------
-- select c.relname as tabelle,
--        c.relrowsecurity as rls_an,
--        c.relforcerowsecurity as rls_erzwungen,
--        (select count(*) from pg_policies p
--          where p.schemaname = 'public' and p.tablename = c.relname) as policies
-- from pg_class c
-- join pg_namespace n on n.oid = c.relnamespace
-- where n.nspname = 'public' and c.relkind = 'r'
-- order by 1;

begin;

-- ---------------------------------------------------------------------------
-- recipes
-- Lesen: jeder angemeldete Nutzer sieht alle Rezepte. Oeffentliche Rezepte
-- haben created_by = null (useRecipes.ts:63), eigene gehoeren dem Nutzer.
-- Schreiben: nur eigene. created_by = null laesst sich damit aus der App
-- heraus nicht erzeugen - oeffentliche Rezepte kommen ausschliesslich ueber
-- den SQL Editor rein, so wie beim Obsidian-Import.
-- ---------------------------------------------------------------------------
alter table public.recipes enable row level security;

drop policy if exists recipes_select on public.recipes;
create policy recipes_select on public.recipes
  for select to authenticated
  using (true);

drop policy if exists recipes_insert_own on public.recipes;
create policy recipes_insert_own on public.recipes
  for insert to authenticated
  with check (created_by = (select auth.uid()));

drop policy if exists recipes_update_own on public.recipes;
create policy recipes_update_own on public.recipes
  for update to authenticated
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()));

drop policy if exists recipes_delete_own on public.recipes;
create policy recipes_delete_own on public.recipes
  for delete to authenticated
  using (created_by = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- ingredients, recipe_steps, utensils
-- Gleiches Muster: lesen alle, schreiben nur, wenn das Elternrezept dem
-- Nutzer gehoert. EditRecipeScreen loescht die Kindzeilen und legt sie neu an
-- (EditRecipeScreen.tsx:269), deshalb braucht es delete und insert.
--
-- Keine Rekursionsgefahr wie bei groups (NOTES.md Abschnitt A): die
-- Unterabfrage trifft recipes, und recipes_select ist "true" - dort wird
-- nicht auf ingredients zurueckverwiesen.
-- ---------------------------------------------------------------------------
alter table public.ingredients   enable row level security;
alter table public.recipe_steps  enable row level security;
alter table public.utensils      enable row level security;

drop policy if exists ingredients_select on public.ingredients;
create policy ingredients_select on public.ingredients
  for select to authenticated
  using (true);

drop policy if exists ingredients_write_own_recipe on public.ingredients;
create policy ingredients_write_own_recipe on public.ingredients
  for all to authenticated
  using (exists (
    select 1 from public.recipes r
    where r.id = ingredients.recipe_id and r.created_by = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.recipes r
    where r.id = ingredients.recipe_id and r.created_by = (select auth.uid())
  ));

drop policy if exists recipe_steps_select on public.recipe_steps;
create policy recipe_steps_select on public.recipe_steps
  for select to authenticated
  using (true);

drop policy if exists recipe_steps_write_own_recipe on public.recipe_steps;
create policy recipe_steps_write_own_recipe on public.recipe_steps
  for all to authenticated
  using (exists (
    select 1 from public.recipes r
    where r.id = recipe_steps.recipe_id and r.created_by = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.recipes r
    where r.id = recipe_steps.recipe_id and r.created_by = (select auth.uid())
  ));

drop policy if exists utensils_select on public.utensils;
create policy utensils_select on public.utensils
  for select to authenticated
  using (true);

drop policy if exists utensils_write_own_recipe on public.utensils;
create policy utensils_write_own_recipe on public.utensils
  for all to authenticated
  using (exists (
    select 1 from public.recipes r
    where r.id = utensils.recipe_id and r.created_by = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.recipes r
    where r.id = utensils.recipe_id and r.created_by = (select auth.uid())
  ));

commit;

-- ---------------------------------------------------------------------------
-- Danach pruefen
-- ---------------------------------------------------------------------------
-- select tablename, policyname, cmd, roles
-- from pg_policies
-- where schemaname = 'public'
--   and tablename in ('recipes', 'ingredients', 'recipe_steps', 'utensils')
-- order by tablename, policyname;
--
-- Gegenprobe ohne Login (sollte jetzt 0 Zeilen liefern, vorher waren es 3):
--   curl "$SUPABASE_URL/rest/v1/recipes?select=id" -H "apikey: $ANON_KEY"

-- ---------------------------------------------------------------------------
-- Nicht abgedeckt
-- ---------------------------------------------------------------------------
-- Fuer groups, group_members, group_preferences, group_swipes und den Storage
-- Bucket recipe-images stehen die Policies weiterhin aus - siehe NOTES.md,
-- Abschnitt "Serverseitige Blocker". Die haengen nicht am Rezept-Import und
-- brauchen eine eigene Runde, inklusive der dort dokumentierten Rekursionsfalle.
