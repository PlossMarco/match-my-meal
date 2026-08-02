-- ZUERST ausfuehren - vor import_rezepte_2026-08-01.sql und vor rls_rezept_tabellen.sql.
--
-- public.ingredients fehlen zwei Spalten, die der App-Code voraussetzt
-- (app/types/index.ts Interface Ingredient, CreateRecipeScreen.tsx:223):
--   recipe_id  - ohne sie laesst sich eine Zutat keinem Rezept zuordnen
--   amount     - die Menge
--
-- Folge bisher: der Insert in CreateRecipeScreen prueft seinen Fehler nicht und
-- scheitert lautlos. Deshalb steht die Tabelle auf 0 Zeilen.
--
-- Die Tabelle ist leer, der Umbau kostet also nichts. Vorher gegenpruefen:
--   select count(*) from public.ingredients;   -- erwartet: 0

begin;

alter table public.ingredients
  add column if not exists recipe_id uuid,
  add column if not exists amount numeric;

-- Fremdschluessel mit cascade: MyRecipesScreen.tsx:54 loescht Rezepte direkt,
-- die Zutaten muessen mitgehen.
alter table public.ingredients
  drop constraint if exists ingredients_recipe_id_fkey;
alter table public.ingredients
  add constraint ingredients_recipe_id_fkey
  foreign key (recipe_id) references public.recipes(id) on delete cascade;

-- Nur zulaessig, solange die Tabelle leer ist - sonst vorher Altzeilen klaeren.
alter table public.ingredients
  alter column recipe_id set not null;

create index if not exists ingredients_recipe_id_idx
  on public.ingredients (recipe_id);

commit;

-- Kontrolle
-- select column_name, data_type, is_nullable
-- from information_schema.columns
-- where table_schema = 'public' and table_name = 'ingredients'
-- order by ordinal_position;
