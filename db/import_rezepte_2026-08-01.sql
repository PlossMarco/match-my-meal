-- Import der Obsidian-Rezeptsammlung (Export vom 01.08.2026)
-- Erzeugt aus D:\Rezepte_Export\rezepte_export.json, gegengeprueft gegen quellen/*.md.
-- Ausfuehren im Supabase SQL Editor (der Anon-Key darf keine oeffentlichen Rezepte anlegen).
--
-- Bloecke:
--   A  30 vollstaendige Rezepte
--   B  11 in der Quelle als unvollstaendig markierte Rezepte
--   C  Boeuf Bourguignon - hat KEINE Zubereitungsschritte, verletzt damit
--      validateRecipeContent (app/lib/recipeValidation.ts:15). Bewusst separat,
--      nur ausfuehren wenn das akzeptiert wird.
--
-- Jeder Block laeuft in einer eigenen Transaktion. Der Insert ist idempotent
-- ueber "where not exists (... where title = ...)": bereits importierte Rezepte
-- werden uebersprungen, Zutaten und Schritte dann ebenfalls.
--
-- Nicht gesetzt (bewusst, siehe README_IMPORT.md):
--   description, image_url, lactose_free, can_be_vegan, pescetarian, low_carb,
--   keto, fructose_free, histamine_free, diabetes_friendly, halal, kosher,
--   high_protein, high_fiber, anti_inflammatory, high_sat_fat, high_sugar,
--   high_sodium, ultra_processed, high_calorie, ingredients.is_vegan
--   -> laufen auf ihren Spalten-Default. Die Naehrwert-Flags werden in der App
--      aus ingredient_suggestions abgeleitet; diese Tabelle existiert derzeit
--      nicht in der Datenbank, die Ableitung ist also noch nicht moeglich.
--
-- prep_time = total_time_min (Vorbereitung + Garzeit + Ruhezeit).
-- Chili-Miso-Pilz-Pasta und Spargelrisotto haben in der Quelle gar keine
-- Zeitangabe. Da recipes.prep_time NOT NULL ist, stehen dort 30 Minuten,
-- geschaetzt aus den Zubereitungsschritten - im jeweiligen Kommentar markiert.
--
-- Voraussetzung: db/fix_ingredients_schema.sql ist gelaufen. public.ingredients
-- hatte weder recipe_id noch amount.


-- ===========================================================================
-- BLOCK A - 30 vollstaendige Rezepte
-- ===========================================================================

begin;

--  1. Baked Oats Blaubeer-Cheesecake   (Baked Oats Blaubeer-Cheesecake.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Baked Oats Blaubeer-Cheesecake', 50, 3, false, false, false, null, false
  where not exists (select 1 from recipes where title = 'Baked Oats Blaubeer-Cheesecake')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Haferflocken (kernig)'::text, 200::numeric, 'g'::text, 0::int, true),
    ('Bananen', 2, null, 1, true),
    ('Sojaprotein (Salted Caramel)', 60, 'g', 2, true),
    ('Milch', 420, 'ml', 3, true),
    ('Backpulver', 5, 'g', 4, true),
    ('gefrorene Blaubeeren', 120, 'g', 5, true),
    ('griechischer Vanillejoghurt', 90, 'g', 6, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Alle Zutaten wie gezeigt schichten und 35–40 Minuten bei 180 °C backen.'::text),
  (2, 'Mit Sojajoghurt und Erdnussbutter servieren.'),
  (3, 'Reste im Kühlschrank aufbewahren und portionsweise 1 Minute in der Mikrowelle erwärmen – oder kalt wie einen Haferriegel essen.')
) as v(step_number, instruction)
;

--  2. Brokkoli-Tofu-Pfanne mit Erdnusssauce   (Brokkoli-Tofu-Pfanne mit Erdnusssauce.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Brokkoli-Tofu-Pfanne mit Erdnusssauce', 40, 4, false, true, false, null, false
  where not exists (select 1 from recipes where title = 'Brokkoli-Tofu-Pfanne mit Erdnusssauce')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('brauner Zucker'::text, 5::numeric, 'g'::text, 0::int, true),
    ('rote Currypaste', 3, 'g', 1, true),
    ('Erdnussbutter', 15, 'g', 2, true),
    ('geröstete Erdnüsse', 100, 'g', 3, true),
    ('Kokosmilch', 400, 'ml', 4, true),
    ('Wasser', 100, 'ml', 5, true),
    ('Sahne', 100, 'ml', 6, true),
    ('Sojasauce nach Bedarf', null, null, 7, true),
    ('Frühlingszwiebeln', 4, null, 8, true),
    ('fester Tofu', 400, 'g', 9, true),
    ('Öl', 105, 'ml', 10, true),
    ('Brokkoliröschen', 800, 'g', 11, true),
    ('Gemüsebrühe', 100, 'ml', 12, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Zucker bei mittlerer Hitze karamellisieren. Currypaste einrühren, Erdnussbutter, Erdnüsse, Kokosmilch und ca. 100 ml Wasser zugeben. Aufkochen, Sahne zugeben und offen 10 Minuten einkochen lassen. Zum Schluss mit Sojasauce würzen.'::text),
  (2, 'Frühlingszwiebeln in schräge Scheiben schneiden, Tofu würfeln. 60 ml Öl im Wok erhitzen, Tofu goldbraun braten, auf Küchenpapier abtropfen lassen. Das Fett entsorgen.'),
  (3, '45 ml Öl erhitzen und den Brokkoli ca. 4 Minuten bei starker Hitze braten, dann mit der Gemüsebrühe ablöschen. Bei mittlerer Hitze 3 Minuten garen. Tofu und Frühlingszwiebeln unterrühren, mit Sojasauce abschmecken und 2 Minuten weitergaren.'),
  (4, 'Erdnusssauce mit dem Gemüse anrichten. Dazu passt Basmatireis sehr gut.')
) as v(step_number, instruction)
;

--  3. Buchweizen-Bowl mit geröstetem Gemüse   (Buchweizen-Bowl mit geröstetem Gemüse.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Buchweizen-Bowl mit geröstetem Gemüse', 45, 2, true, true, true, null, false
  where not exists (select 1 from recipes where title = 'Buchweizen-Bowl mit geröstetem Gemüse')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Buchweizen (glutenfrei, trotz des Namens kein Weizen)'::text, 150::numeric, 'g'::text, 0::int, true),
    ('Zucchini', 1, null, 1, true),
    ('Paprika', 1, null, 2, true),
    ('rote Zwiebel', 1, null, 3, true),
    ('Tahini-Dressing: Tahini, Zitrone, Wasser, Salz', null, null, 4, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Gemüse im Ofen rösten.'::text),
  (2, 'Buchweizen kochen.'),
  (3, 'Mit dem Tahini-Dressing servieren.')
) as v(step_number, instruction)
;

--  4. Chili sin Carne mit Reis   (Chili sin Carne mit Reis.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Chili sin Carne mit Reis', 35, 4, true, true, true, null, false
  where not exists (select 1 from recipes where title = 'Chili sin Carne mit Reis')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Kidneybohnen (1 Dose)'::text, 400::numeric, 'g'::text, 0::int, true),
    ('schwarze Bohnen (1 Dose)', 400, 'g', 1, true),
    ('gehackte Tomaten (1 Dose)', 400, 'g', 2, true),
    ('Mais', null, null, 3, true),
    ('Paprika', null, null, 4, true),
    ('Zwiebel', null, null, 5, true),
    ('Kreuzkümmel', null, null, 6, true),
    ('Paprikapulver', null, null, 7, true),
    ('Chili', null, null, 8, true),
    ('Reis als Beilage', null, null, 9, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Alles zusammen ca. 20 Minuten köcheln lassen.'::text),
  (2, 'Mit Reis servieren.')
) as v(step_number, instruction)
;

--  5. Cremige grüne Rigatoni   (Creamy Green Rigatoni.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Cremige grüne Rigatoni', 30, 4, true, true, false, null, false
  where not exists (select 1 from recipes where title = 'Cremige grüne Rigatoni')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Grünkohl (oder Spinat)'::text, 250::numeric, 'g'::text, 0::int, true),
    ('Knoblauchzehen', 2, null, 1, true),
    ('natives Olivenöl extra', 30, 'ml', 2, true),
    ('Zitrone', 1, null, 3, true),
    ('geröstete Nussmischung (optional)', 100, 'g', 4, false),
    ('Seidentofu', 300, 'g', 5, true),
    ('Hefeflocken', 15, 'g', 6, true),
    ('Rigatoni (80 g pro Person)', 320, 'g', 7, true),
    ('Nudelwasser', null, null, 8, true),
    ('Chiliflocken', null, null, 9, true),
    ('Salz', null, null, 10, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Grünkohlblätter von den Strünken trennen (die Strünke ergeben knusprig gebraten einen guten Snack).'::text),
  (2, 'Grünkohl in kochendem Wasser blanchieren, bis er kräftiger grün wird (1–2 Minuten). Wasser ausdrücken.'),
  (3, 'In eine Küchenmaschine oder einen Mixer geben, Knoblauch dazureiben, Olivenöl zugeben und mixen.'),
  (4, 'Ränder abschaben, dann Zitronensaft, ggf. Nüsse, Seidentofu und Hefeflocken zugeben. Mixen und mit Salz und Pfeffer abschmecken.'),
  (5, 'Pasta in Salzwasser kochen. Al dente abgießen, dabei etwas stärkehaltiges Nudelwasser auffangen.'),
  (6, 'Eine Kelle Nudelwasser in die Sauce rühren, um sie zu lockern, dann die Sauce zur Pasta geben und vermengen. Bei Bedarf mehr Nudelwasser zugeben.'),
  (7, 'In Schüsseln anrichten, mit Chiliflocken und einem Schuss Olivenöl toppen.')
) as v(step_number, instruction)
;

--  6. Cremige toskanische Pilze   (Creamy Tuscan Marry Me Mushrooms.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Cremige toskanische Pilze', 30, 4, false, true, false, null, false
  where not exists (select 1 from recipes where title = 'Cremige toskanische Pilze')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Butter (ungesalzen)'::text, 30::numeric, 'g'::text, 0::int, true),
    ('je 3 g Salz', null, null, 1, true),
    ('schwarzer Pfeffer', 1, 'g', 2, true),
    ('Champignons', 450, 'g', 3, true),
    ('Kirschtomaten', 285, 'g', 4, true),
    ('Knoblauchzehen', 4, null, 5, true),
    ('getrocknete Tomaten', 75, 'g', 6, true),
    ('Gemüsebrühe', 240, 'ml', 7, true),
    ('Sahne', 240, 'ml', 8, true),
    ('Parmesan', 40, 'g', 9, true),
    ('Basilikum', 5, 'g', 10, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, '**Würzbasis:** Butter mit Salz, Oregano, Chiliflocken, Paprikapulver und Pfeffer in einer großen Pfanne bei mittlerer Hitze schmelzen, ca. 1 Minute.'::text),
  (2, '**Einlage:** Champignons, Kirschtomaten, Knoblauch und getrocknete Tomaten zugeben. Offen und unter häufigem Rühren garen, bis die Pilze ihr Wasser abgegeben haben und die Flüssigkeit verdampft ist und die Tomaten eine dicke Sauce bilden, ca. 15 Minuten.'),
  (3, '**Brühe:** Gemüsebrühe einrühren und weitergaren, bis die Sauce wieder eindickt, ca. 10 Minuten.'),
  (4, '**Finish:** Von der Hitze nehmen. Sahne, Parmesan und Basilikum einrühren. Warm mit Reis, Pasta oder Brot servieren.')
) as v(step_number, instruction)
;

--  7. Crispy Rice Salad (inspiriert von Nam Khao)   (Crispy Rice Salad.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Crispy Rice Salad (inspiriert von Nam Khao)', 50, 3, true, true, false, null, false
  where not exists (select 1 from recipes where title = 'Crispy Rice Salad (inspiriert von Nam Khao)')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('gekochter Basmatireis'::text, 425::numeric, 'g'::text, 0::int, true),
    ('rote Thai-Currypaste', 30, 'g', 1, true),
    ('helle Sojasauce oder vegane Fischsauce', 15, 'ml', 2, true),
    ('helle Sojasauce oder vegane Fischsauce', 30, 'ml', 3, true),
    ('Chili', 1, null, 4, true),
    ('Knoblauchzehen', 2, null, 5, true),
    ('Saft einer halben Limette', null, null, 6, true),
    ('Zucker', 25, 'g', 7, true),
    ('Wasser', 60, 'ml', 8, true),
    ('Minze', 1, 'Bund', 9, true),
    ('Petersilie oder Koriander', 1, 'Bund', 10, true),
    ('Gurke', 1, null, 11, true),
    ('Geröstete Kokosflocken und Erdnüsse', null, null, 12, true),
    ('Röstzwiebeln', null, null, 13, true),
    ('Salatblätter zum Servieren', null, null, 14, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Reis mit Currypaste und Sojasauce vermischen und bei 200 °C Umluft 30 Minuten backen, nach der Hälfte der Zeit umrühren.'::text),
  (2, 'Alle Dressing-Zutaten vermischen.'),
  (3, 'Alle Zutaten in einer Schüssel mit dem Dressing vermengen.'),
  (4, 'In Salatblättern als Wraps servieren.')
) as v(step_number, instruction)
;

--  8. Gebackene Auberginen mit Tomatensauce und Kichererbsen   (Gebackene Auberginen mit Tomatensauce und Kichererbsen.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Gebackene Auberginen mit Tomatensauce und Kichererbsen', 45, 2, true, true, true, null, false
  where not exists (select 1 from recipes where title = 'Gebackene Auberginen mit Tomatensauce und Kichererbsen')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Auberginen'::text, 2::numeric, null::text, 0::int, true),
    ('gehackte Tomaten (1 Dose)', 400, 'g', 1, true),
    ('Kichererbsen (1 Dose)', 400, 'g', 2, true),
    ('Knoblauch', null, null, 3, true),
    ('Oregano', null, null, 4, true),
    ('Olivenöl', null, null, 5, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Auberginen im Ofen ca. 25 Minuten vorbacken.'::text),
  (2, 'Mit der Tomaten-Kichererbsen-Sauce belegen.'),
  (3, 'Nochmal 10 Minuten backen.')
) as v(step_number, instruction)
;

--  9. Gebackene Äpfel mit Nuss-Zimt-Füllung   (Gebackene Äpfel mit Nuss-Zimt-Füllung.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Gebackene Äpfel mit Nuss-Zimt-Füllung', 35, 4, true, true, true, null, false
  where not exists (select 1 from recipes where title = 'Gebackene Äpfel mit Nuss-Zimt-Füllung')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Äpfel'::text, 4::numeric, null::text, 0::int, true),
    ('Gehackte Nüsse', null, null, 1, true),
    ('Rosinen', null, null, 2, true),
    ('Zimt', null, null, 3, true),
    ('Ahornsirup pro Apfel', 5, 'ml', 4, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Füllung in die Äpfel geben.'::text),
  (2, 'Im Ofen ca. 25 Minuten bei 180 °C backen.')
) as v(step_number, instruction)
;

-- 10. Gebackener Blumenkohl (Buffalo-Style) mit Reis und Salat   (Gebackener Blumenkohl Buffalo-Style.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Gebackener Blumenkohl (Buffalo-Style) mit Reis und Salat', 35, 2, true, true, true, null, false
  where not exists (select 1 from recipes where title = 'Gebackener Blumenkohl (Buffalo-Style) mit Reis und Salat')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Blumenkohl'::text, 1::numeric, null::text, 0::int, true),
    ('Scharfe Sauce (z. B. Chilisauce)', null, null, 1, true),
    ('Reis als Beilage', null, null, 2, true),
    ('Grüner Salat als Beilage', null, null, 3, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Blumenkohl mit der Sauce ummanteln.'::text),
  (2, 'Im Ofen ca. 25 Minuten backen, bis er knusprig ist.'),
  (3, 'Mit Reis und grünem Salat servieren.')
) as v(step_number, instruction)
;

-- 11. Gefüllte Paprika mit Reis-Gemüse-Füllung   (Gefüllte Paprika mit Reis-Gemüse-Füllung.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Gefüllte Paprika mit Reis-Gemüse-Füllung', 45, 4, true, true, true, null, false
  where not exists (select 1 from recipes where title = 'Gefüllte Paprika mit Reis-Gemüse-Füllung')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Paprika'::text, 4::numeric, null::text, 0::int, true),
    ('Reis', null, null, 1, true),
    ('Zucchini', null, null, 2, true),
    ('Tomaten', null, null, 3, true),
    ('Zwiebel', null, null, 4, true),
    ('Kräuter nach Wahl', null, null, 5, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Füllung anbraten.'::text),
  (2, 'In die ausgehöhlten Paprika füllen.'),
  (3, 'Im Ofen ca. 25 Minuten backen.')
) as v(step_number, instruction)
;

-- 12. Gefüllte Süßkartoffeln   (Gefüllte Süßkartoffeln.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Gefüllte Süßkartoffeln', 50, 2, true, true, true, null, false
  where not exists (select 1 from recipes where title = 'Gefüllte Süßkartoffeln')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Süßkartoffeln'::text, 2::numeric, null::text, 0::int, true),
    ('schwarze Bohnen (1 Dose)', 400, 'g', 1, true),
    ('Avocado', 1, null, 2, true),
    ('Limette', 1, null, 3, true),
    ('Koriander', null, null, 4, true),
    ('Paprikapulver', null, null, 5, true),
    ('Kreuzkümmel', null, null, 6, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Süßkartoffeln im Ofen ca. 40 Minuten backen.'::text),
  (2, 'Aufschneiden und mit der Bohnenmischung und Avocado füllen.')
) as v(step_number, instruction)
;

-- 13. Gochujang-Honig-Tempeh-Nuggets   (Gochujang-Honig-Tempeh-Nuggets.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Gochujang-Honig-Tempeh-Nuggets', 35, 4, true, true, false, null, false
  where not exists (select 1 from recipes where title = 'Gochujang-Honig-Tempeh-Nuggets')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Tempeh'::text, 150::numeric, 'g'::text, 0::int, true),
    ('Mehl', 120, 'g', 1, true),
    ('Pflanzenmilch', 240, 'ml', 2, true),
    ('Pankomehl', 100, 'g', 3, true),
    ('Salz', null, null, 4, true),
    ('Öl zum Frittieren bzw. Besprühen', null, null, 5, true),
    ('Gochujang', 15, 'g', 6, true),
    ('scharfe Sauce', 15, 'ml', 7, true),
    ('Ahornsirup', 15, 'ml', 8, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Tempeh in nuggetgroße Stücke zupfen.'::text),
  (2, 'Mehl, Pflanzenmilch und Salz in einer Schüssel zu einem Teig verrühren. Tempehstücke erst im Teig, dann im Panko wenden.'),
  (3, 'Bei 200 °C in Heißluftfritteuse oder Ofen mit Öl besprühen und ca. 20 Minuten backen, bis sie knusprig und goldbraun sind.'),
  (4, 'Saucenzutaten verrühren, die Nuggets darin wenden und mit einem Dip nach Wahl servieren.')
) as v(step_number, instruction)
;

-- 14. Harissa-Karotten mit Kichererbsen, Joghurt und Feta   (Harissa-Karotten mit Kichererbsen.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Harissa-Karotten mit Kichererbsen, Joghurt und Feta', 55, 4, false, true, false, null, false
  where not exists (select 1 from recipes where title = 'Harissa-Karotten mit Kichererbsen, Joghurt und Feta')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('große Karotten'::text, 6::numeric, null::text, 0::int, true),
    ('Olivenöl', 30, 'ml', 1, true),
    ('Honig', 15, 'ml', 2, true),
    ('Knoblauchpulver', 1, 'g', 3, true),
    ('geräuchertes Paprikapulver', 1, 'g', 4, true),
    ('Salz', null, null, 5, true),
    ('Kichererbsen (1 Dose, abgetropft)', 400, 'g', 6, true),
    ('Harissa', 30, 'g', 7, true),
    ('Olivenöl', 15, 'ml', 8, true),
    ('Salz', null, null, 9, true),
    ('griechischer Joghurt', 120, 'g', 10, true),
    ('Feta', 75, 'g', 11, true),
    ('Petersilie', 5, 'g', 12, true),
    ('Tahini', 15, 'ml', 13, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Ofen auf 200 °C vorheizen, Backblech mit Backpapier auslegen. Karotten mit Olivenöl, Honig, Knoblauchpulver, Paprikapulver und Salz vermengen, auf dem Blech verteilen und 15 Minuten backen.'::text),
  (2, 'Kichererbsen abgießen, abspülen und trocken tupfen. In einer Schüssel mit Harissa, Olivenöl, Salz und Pfeffer vermengen.'),
  (3, 'Karotten wenden und auf eine Blechhälfte schieben. Kichererbsen auf der anderen Hälfte verteilen. Weitere 20–25 Minuten backen.'),
  (4, '5–10 Minuten abkühlen lassen. Joghurt auf einer Servierplatte verstreichen, Karotten und Kichererbsen daraufgeben, mit Feta, Petersilie und Tahini toppen.')
) as v(step_number, instruction)
;

-- 15. Karotten-Radieschen-Pfanne   (Karotten-Radieschen-Pfanne.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Karotten-Radieschen-Pfanne', 30, 2, true, true, false, null, false
  where not exists (select 1 from recipes where title = 'Karotten-Radieschen-Pfanne')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Karotten'::text, 800::numeric, 'g'::text, 0::int, true),
    ('Radieschen', 1, 'Bund', 1, true),
    ('Ingwer', 20, 'g', 2, true),
    ('Olivenöl', 30, 'ml', 3, true),
    ('Kreuzkümmel', 2, 'g', 4, true),
    ('Koriander', 2, 'g', 5, true),
    ('Erdnussbutter', 30, 'g', 6, true),
    ('Bio-Limette', 1, null, 7, true),
    ('Granatapfel', 1, null, 8, true),
    ('Petersilie', 1, 'Bund', 9, true),
    ('Salz', null, null, 10, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Karotten schälen und würfeln. Ingwer schälen und fein würfeln. Radieschen putzen, waschen und in Scheiben schneiden.'::text),
  (2, 'Olivenöl in einer Pfanne bei mittlerer Hitze erhitzen und den Ingwer 1–2 Minuten andünsten. Karotten zugeben und 7–8 Minuten weiterdünsten. Kreuzkümmel und Koriander 2 Minuten mitdünsten. Radieschen zugeben und 2 Minuten weiterdünsten.'),
  (3, 'Limette halbieren und auspressen. Granatapfel halbieren und die Kerne auslösen (über einer Schüssel mit einem Holzlöffel auf die Schale klopfen). Petersilie waschen, trocken schütteln und fein hacken.'),
  (4, 'Karotten mit dem Limettensaft ablöschen. Erdnussbutter zugeben, mit Salz und Pfeffer würzen. Mit Granatapfelkernen und Petersilie bestreut servieren.')
) as v(step_number, instruction)
;

-- 16. Kartoffel-Gemüse-Curry   (Kartoffel-Gemüse-Curry.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Kartoffel-Gemüse-Curry', 35, 4, true, true, true, null, false
  where not exists (select 1 from recipes where title = 'Kartoffel-Gemüse-Curry')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Kartoffeln'::text, null::numeric, null::text, 0::int, true),
    ('Karotten', null, null, 1, true),
    ('Erbsen', null, null, 2, true),
    ('Kokosmilch (1 Dose)', 400, 'ml', 3, true),
    ('Currypaste oder Currypulver', null, null, 4, true),
    ('Ingwer', null, null, 5, true),
    ('Knoblauch', null, null, 6, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Gemüse in der Currysauce ca. 20 Minuten köcheln lassen, bis die Kartoffeln weich sind.'::text)
) as v(step_number, instruction)
;

-- 17. Klassischer Semmelknödel   (Klassischer Semmelknödel.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Klassischer Semmelknödel', 50, 8, false, true, false, null, false
  where not exists (select 1 from recipes where title = 'Klassischer Semmelknödel')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Weißbrot oder Semmeln (2–3 Tage alt)'::text, 500::numeric, 'g'::text, 0::int, true),
    ('Milch', 500, 'ml', 1, true),
    ('Eier (Größe M, verquirlt)', 2, null, 2, true),
    ('große Zwiebel', 1, null, 3, true),
    ('Butter (für die Pfanne)', 5, 'g', 4, true),
    ('Petersilie', 0.5, 'Bund', 5, true),
    ('Muskat', 1, 'Prise', 6, true),
    ('Pfeffer', 1, 'Prise', 7, true),
    ('Salz', 1, 'Prise', 8, true),
    ('Weizenmehl (zum Formen)', 30, 'g', 9, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Semmeln in sehr dünne Scheiben (5–10 mm) oder kleine Würfel schneiden (alternativ ca. 300 g fertige Semmelwürfel). Milch erwärmen, darübergießen und einige Minuten ziehen lassen.'::text),
  (2, 'Salz, Pfeffer, Muskat, Petersilie und die verquirlten Eier mit feuchten Händen unter die eingeweichte Masse kneten.'),
  (3, 'Zwiebel schälen, fein reiben oder schneiden und in Butter leicht andünsten (nicht bräunen). Unter die Knödelmasse geben und gut durchkneten.'),
  (4, 'Mit feuchten Händen (oder einem Eisportionierer) Knödel formen, den Teig gut zusammendrücken und in Mehl wenden.'),
  (5, 'Knödel in einem großen Topf mit leicht siedendem Salzwasser 15–20 Minuten ziehen lassen (Wasser darf nicht mehr kochen), bis sie nach oben steigen.'),
  (6, 'Mit einem Schaumlöffel aus dem Wasser heben.')
) as v(step_number, instruction)
;

-- 18. Kokos-Reispudding   (Kokos-Reispudding.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Kokos-Reispudding', 30, 2, true, true, true, null, false
  where not exists (select 1 from recipes where title = 'Kokos-Reispudding')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Rundkornreis'::text, 100::numeric, 'g'::text, 0::int, true),
    ('Kokosmilch', 400, 'ml', 1, true),
    ('Wasser', 200, 'ml', 2, true),
    ('Ahornsirup', 30, 'ml', 3, true),
    ('Zimt', null, null, 4, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Alles ca. 25 Minuten köcheln lassen, bis es cremig ist.'::text),
  (2, 'Warm oder kalt servieren.')
) as v(step_number, instruction)
;

-- 19. Lachs mit Dill-Senf-Sauce, Spargel und Ofenkartoffeln   (Lachs mit Dill-Senf-Sauce, Spargel und Ofenkartoffeln.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Lachs mit Dill-Senf-Sauce, Spargel und Ofenkartoffeln', 50, 2, false, false, false, null, false
  where not exists (select 1 from recipes where title = 'Lachs mit Dill-Senf-Sauce, Spargel und Ofenkartoffeln')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Lachs'::text, 250::numeric, 'g'::text, 0::int, true),
    ('Kartoffeln', 200, 'g', 1, true),
    ('Olivenöl', 30, 'ml', 2, true),
    ('Bratkartoffelgewürz', null, null, 3, true),
    ('Spargel', 500, 'g', 4, true),
    ('Butter', 15, 'g', 5, true),
    ('Knoblauchzehen', 2, null, 6, true),
    ('süßer Senf', 15, 'g', 7, true),
    ('scharfer Senf', 15, 'g', 8, true),
    ('Sahne', 200, 'ml', 9, true),
    ('Dill', 5, 'g', 10, true),
    ('Saft einer halben Zitrone', null, null, 11, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Kartoffeln waschen und in mundgerechte Stücke schneiden.'::text),
  (2, 'In eine Auflaufform geben, mit Olivenöl beträufeln, mit Bratkartoffelgewürz und Salz würzen und ca. 35 Minuten bei 220 °C backen.'),
  (3, 'Holzige Enden des Spargels entfernen.'),
  (4, 'Etwas Öl in einer Pfanne erhitzen und den Spargel beidseitig anbraten, danach herausnehmen.'),
  (5, 'Den Lachs in derselben Pfanne goldbraun braten.'),
  (6, 'Butter in einem Topf schmelzen, Knoblauch, süßen und scharfen Senf zugeben und mit der Sahne ablöschen.'),
  (7, 'Sauce mit Dill, Salz und Zitronensaft abschmecken.'),
  (8, 'Ofenkartoffeln mit Spargel, Lachs und Dill-Senf-Sauce servieren.')
) as v(step_number, instruction)
;

-- 20. Linsen-Curry (Dal)   (Linsen-Curry (Dal).md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Linsen-Curry (Dal)', 30, 4, true, true, true, null, false
  where not exists (select 1 from recipes where title = 'Linsen-Curry (Dal)')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('rote Linsen'::text, 200::numeric, 'g'::text, 0::int, true),
    ('Kokosmilch (1 Dose)', 400, 'ml', 1, true),
    ('Currygewürz', null, null, 2, true),
    ('Kurkuma', null, null, 3, true),
    ('Ingwer', null, null, 4, true),
    ('Knoblauch', null, null, 5, true),
    ('Spinat', null, null, 6, true),
    ('Reis als Beilage', null, null, 7, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Linsen mit den Gewürzen und der Kokosmilch 15–20 Minuten köcheln lassen.'::text),
  (2, 'Am Ende den Spinat unterrühren.'),
  (3, 'Mit Reis servieren.')
) as v(step_number, instruction)
;

-- 21. Mediterrane Radieschen-Pasta   (Mediterrane Radieschen-Pasta.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Mediterrane Radieschen-Pasta', 30, 4, true, true, false, null, false
  where not exists (select 1 from recipes where title = 'Mediterrane Radieschen-Pasta')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Radieschen'::text, 1::numeric, 'Bund'::text, 0::int, true),
    ('grüne Oliven', 16, null, 1, true),
    ('Kapern', 15, 'g', 2, true),
    ('getrocknete Tomaten', 10, null, 3, true),
    ('Basilikum', 1, 'Bund', 4, true),
    ('Frühlingszwiebeln', 1, 'Bund', 5, true),
    ('Olivenöl', 90, 'ml', 6, true),
    ('Chiliflocken', 2, 'g', 7, true),
    ('Salz', null, null, 8, true),
    ('Farfalle', 500, 'g', 9, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Wasser in einem großen Topf zum Kochen bringen, salzen und die Pasta nach Packungsanleitung al dente kochen.'::text),
  (2, 'Radieschen achteln. Getrocknete Tomaten und Frühlingszwiebeln in feine Streifen schneiden. Oliven je nach Größe vierteln oder achteln. Basilikumblätter abzupfen.'),
  (3, 'Gemüse mit Kapern, Chiliflocken und Olivenöl in eine Schüssel geben, gut vermengen und mit Salz und Pfeffer abschmecken.'),
  (4, 'Nudeln abgießen, auf Teller verteilen, das Gemüse darübergeben, vermengen und servieren.')
) as v(step_number, instruction)
;

-- 22. Original mexikanische Salsa   (Mexikanische Salsa.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Original mexikanische Salsa', 40, 2, true, true, false, null, false
  where not exists (select 1 from recipes where title = 'Original mexikanische Salsa')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Chilischote'::text, 1::numeric, null::text, 0::int, true),
    ('rote Paprika', 2, null, 1, true),
    ('Tomaten', 4, null, 2, true),
    ('weiße Zwiebeln', 2, null, 3, true),
    ('Zitronensaft', 45, 'ml', 4, true),
    ('Zucker', 25, 'g', 5, true),
    ('Salz', 5, 'g', 6, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Zwiebeln schälen und fein hacken. Chilischote waschen und in feine Ringe schneiden.'::text),
  (2, 'Paprika waschen, entkernen und in kleine Würfel schneiden. Geschälte Tomaten grob schneiden.'),
  (3, 'Zwiebeln, Chili- und Paprikastücke in einen Topf geben.'),
  (4, 'Zitronensaft, Tomaten und Zucker zugeben, salzen und alles ca. 30 Minuten köcheln lassen, dabei regelmäßig umrühren.'),
  (5, 'Mit Salz, Zucker und Zitronensaft abschmecken und entweder pürieren oder grob stückig lassen.'),
  (6, 'Salsa abkühlen lassen und servieren oder noch heiß in sterile Schraubgläser füllen.')
) as v(step_number, instruction)
;

-- 23. Oreo-Protein-Cheesecake   (Oreo-Protein-Cheesecake.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Oreo-Protein-Cheesecake', 50, 8, false, false, false, null, false
  where not exists (select 1 from recipes where title = 'Oreo-Protein-Cheesecake')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Eier'::text, 2::numeric, null::text, 0::int, true),
    ('Frischkäse light (0,2 %)', 200, 'g', 1, true),
    ('griechischer Joghurt light', 200, 'g', 2, true),
    ('Magerquark', 500, 'g', 3, true),
    ('Pck. Vanillepuddingpulver', 1, null, 4, true),
    ('Süßungsmittel', 15, 'g', 5, true),
    ('Oreos', 2, null, 6, true),
    ('Schokoglasur', 15, 'g', 7, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Alle Zutaten vermischen.'::text),
  (2, '30–40 Minuten bei 170 °C Umluft backen.'),
  (3, '1 Stunde abkühlen lassen.')
) as v(step_number, instruction)
;

-- 24. Pizzateig   (Pizzateig.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Pizzateig', 2180, 8, true, true, false, null, false
  where not exists (select 1 from recipes where title = 'Pizzateig')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Wasser (Zimmertemperatur)'::text, 765::numeric, 'ml'::text, 0::int, true),
    ('Trockenhefe', 8, 'g', 1, true),
    ('Pizzamehl', 1275, 'g', 2, true),
    ('Olivenöl', 80, 'ml', 3, true),
    ('Salz', 24, 'g', 4, true),
    ('Zucker oder Honig', 20, 'g', 5, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Hefe in einer großen Schüssel im zimmerwarmen Wasser (ca. 37 °C) auflösen und beiseitestellen. Mehl in einer zweiten großen Schüssel abwiegen.'::text),
  (2, 'Olivenöl zum Hefewasser geben. Das Mehl nach und nach einarbeiten (bei Maschinenknetung tassenweise; bei Handknetung alles auf einmal). Das Salz erst zur Hälfte der Knetzeit zugeben, damit die Hefe nicht abstirbt. Kneten, bis der Teig grob zusammenhält – er muss nicht perfekt sein.'),
  (3, 'In einen luftdichten Behälter geben, der Platz zum Verdoppeln lässt. Die Teigoberfläche mit Frischhaltefolie abdecken, damit sich keine harte Haut bildet. Sofort in den Kühlschrank stellen und mindestens 12, höchstens 36 Stunden gehen lassen.'),
  (4, 'Nach der Stockgare in Teiglinge zu 270–285 g teilen (ergibt bequeme Pizzen mit ca. 30 cm Durchmesser) und in luftdichte Behälter legen. Wenn die Pizza am selben Abend gebacken wird, die Teiglinge mindestens 2 Stunden bei Raumtemperatur stehen lassen. Im Kühlschrank können sie bis zu 1 Woche weiter reifen.')
) as v(step_number, instruction)
;

-- 25. Proteinpizzataschen   (Proteinpizzataschen.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Proteinpizzataschen', 15, 2, false, true, false, null, false
  where not exists (select 1 from recipes where title = 'Proteinpizzataschen')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Mehl'::text, 100::numeric, 'g'::text, 0::int, true),
    ('Backpulver', 5, 'g', 1, true),
    ('Salz', 2, 'g', 2, true),
    ('Magerquark', 100, 'g', 3, true),
    ('Tomatensauce', 100, 'g', 4, true),
    ('Kräutersalz', null, null, 5, true),
    ('Cheddar', 50, 'g', 6, true),
    ('Knoblauchzehe', 1, null, 7, true),
    ('Käse', 2, 'Scheiben', 8, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Teig aus Mehl, Backpulver, Salz und Magerquark kneten und in 2 Stücke teilen.'::text),
  (2, 'Teigstücke ausrollen.'),
  (3, 'Tomatensauce mit Kräutersalz, Cheddar und Knoblauch verrühren.'),
  (4, 'Sauce auf den Teiglingen verteilen.'),
  (5, 'Käse darauflegen und die Taschen zusammenklappen.'),
  (6, 'Pizzataschen ca. 5 Minuten in der Pfanne backen.')
) as v(step_number, instruction)
;

-- 26. Quinoa-Salat mit Kichererbsen   (Quinoa-Salat mit Kichererbsen.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Quinoa-Salat mit Kichererbsen', 15, 2, true, true, true, null, false
  where not exists (select 1 from recipes where title = 'Quinoa-Salat mit Kichererbsen')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Quinoa (gekocht)'::text, 150::numeric, 'g'::text, 0::int, true),
    ('Kichererbsen (1 Dose)', 400, 'g', 1, true),
    ('Gurke', null, null, 2, true),
    ('Tomaten', null, null, 3, true),
    ('Petersilie', null, null, 4, true),
    ('Zitronensaft', null, null, 5, true),
    ('Olivenöl', null, null, 6, true),
    ('Salz', null, null, 7, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Alle Zutaten vermengen.'::text),
  (2, 'Schmeckt auch am nächsten Tag noch gut – ideal für Ausflüge zum Mitnehmen.')
) as v(step_number, instruction)
;

-- 27. Schoko-Avocado-Mousse   (Schoko-Avocado-Mousse.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Schoko-Avocado-Mousse', 10, 2, true, true, true, null, false
  where not exists (select 1 from recipes where title = 'Schoko-Avocado-Mousse')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('reife Avocados'::text, 2::numeric, null::text, 0::int, true),
    ('Kakaopulver', 20, 'g', 1, true),
    ('Ahornsirup', 45, 'ml', 2, true),
    ('Schuss Pflanzenmilch', 1, null, 3, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Alles im Mixer glatt pürieren.'::text),
  (2, 'Kalt stellen. Schnell gemacht, braucht keinen Ofen.')
) as v(step_number, instruction)
;

-- 28. Specklinsen mit Knödel   (Specklinsen mit Knödel.md)
--     Hinweis: keine Mengenangaben
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Specklinsen mit Knödel', 80, 4, false, false, false, null, false
  where not exists (select 1 from recipes where title = 'Specklinsen mit Knödel')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Linsen'::text, null::numeric, null::text, 0::int, true),
    ('Lorbeerblätter', null, null, 1, true),
    ('Thymian', null, null, 2, true),
    ('Speck', null, null, 3, true),
    ('Zwiebel', null, null, 4, true),
    ('Knoblauch', null, null, 5, true),
    ('Mehl', null, null, 6, true),
    ('Tomatenmark', null, null, 7, true),
    ('Rindsuppe', null, null, 8, true),
    ('Kapern', null, null, 9, true),
    ('Dijonsenf', null, null, 10, true),
    ('Salz', null, null, 11, true),
    ('Butter', null, null, 12, true),
    ('Semmelknödel (siehe [[Klassischer Semmelknödel]])', null, null, 13, true),
    ('Schnittlauch', null, null, 14, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Linsen über Nacht einweichen und am nächsten Tag mit Lorbeer und Thymian ohne Salz kochen.'::text),
  (2, 'Linsen abseihen, Lorbeer und Thymian entfernen.'),
  (3, 'Speck und Zwiebel in kleine Würfel schneiden.'),
  (4, 'Speck ohne Öl in einem Topf knusprig braten und herausnehmen.'),
  (5, 'Das Fett im Topf lassen, bei Bedarf etwas Butter zugeben.'),
  (6, 'Zwiebel glasig dünsten, dann den Knoblauch zugeben.'),
  (7, 'Etwas Mehl zugeben und anschwitzen.'),
  (8, 'Tomatenmark mitrösten, dann die Rindsuppe angießen.'),
  (9, 'Köcheln lassen, bis es cremig ist, bei Bedarf mit dem Stabmixer pürieren.'),
  (10, 'Linsen, Kapern, Dijonsenf, Salz, Pfeffer und den knusprigen Speck zugeben.'),
  (11, 'Durchrühren, kurz köcheln lassen und abschmecken.'),
  (12, 'Semmelknödel in etwas Butter knusprig toasten.'),
  (13, 'Specklinsen anrichten, die knusprigen Semmelknödel darauflegen und mit Schnittlauch garnieren.')
) as v(step_number, instruction)
;

-- 29. Veganer Big-Mac-Wrap   (Veganer Big-Mac-Wrap.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Veganer Big-Mac-Wrap', 25, 2, true, true, false, null, false
  where not exists (select 1 from recipes where title = 'Veganer Big-Mac-Wrap')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('vegane Mayonnaise'::text, 100::numeric, 'ml'::text, 0::int, true),
    ('Ketchup', 30, 'ml', 1, true),
    ('Zwiebel', 15, 'g', 2, true),
    ('Essiggurken', 15, 'g', 3, true),
    ('Knoblauchpulver', 2, 'g', 4, true),
    ('Essiggurkenwasser', 15, 'ml', 5, true),
    ('Salz', null, null, 6, true),
    ('Kopf Eisbergsalat', 0.25, null, 7, true),
    ('veganes Hack', 250, 'g', 8, true),
    ('veganer Käse', 2, 'Scheiben', 9, true),
    ('Wraps', 2, null, 10, true),
    ('Salz', null, null, 11, true),
    ('Öl zum Braten', null, null, 12, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Alle Saucenzutaten in ein Schraubglas geben, gut verschließen und schütteln, bis alles verbunden ist. Salat grob hacken.'::text),
  (2, 'Aus dem veganen Hack 2 Patties formen, salzen, pfeffern und in einer Pfanne mit etwas Öl von beiden Seiten knusprig braten.'),
  (3, 'Wrap mit Käse, Sauce, Pattie und Salat belegen, einschlagen und in der Pfanne von beiden Seiten goldbraun braten.')
) as v(step_number, instruction)
;

-- 30. Veganer Mohn-Käsekuchen mit Streuseln   (Veganer Mohn-Käsekuchen mit Streuseln.md)
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Veganer Mohn-Käsekuchen mit Streuseln', 80, 8, true, true, false, null, false
  where not exists (select 1 from recipes where title = 'Veganer Mohn-Käsekuchen mit Streuseln')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Mehl'::text, 225::numeric, 'g'::text, 0::int, true),
    ('Zucker', 125, 'g', 1, true),
    ('Backpulver', 5, 'g', 2, true),
    ('Salz', 1, 'Prise', 3, true),
    ('Pck. Vanillezucker', 1, null, 4, true),
    ('Orangenabrieb (optional)', null, null, 5, false),
    ('pflanzliche Margarine', 120, 'g', 6, true),
    ('Pflanzenmilch', 30, 'ml', 7, true),
    ('Pck. Vanillepuddingpulver', 0.5, null, 8, true),
    ('Zucker', 15, 'g', 9, true),
    ('Pflanzenmilch', 45, 'ml', 10, true),
    ('Soja- oder Hafermilch', 200, 'ml', 11, true),
    ('gemahlener Mohn', 50, 'g', 12, true),
    ('pflanzliche Margarine', 50, 'g', 13, true),
    ('Pck. Vanillepuddingpulver', 0.5, null, 14, true),
    ('Zucker', 40, 'g', 15, true),
    ('vegane Schlagcreme', 50, 'ml', 16, true),
    ('veganer Quark (oder Skyr)', 250, 'g', 17, true),
    ('Zitronensaft', 15, 'ml', 18, true),
    ('Mehl', 50, 'g', 19, true),
    ('brauner Zucker', 25, 'g', 20, true),
    ('pflanzliche Margarine (kalt)', 40, 'g', 21, true),
    ('Salz', 1, 'Prise', 22, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Mürbeteig zubereiten und in einer Backform verteilen.'::text),
  (2, 'Mohnmasse aus angerührtem Puddingpulver, Pflanzenmilch und gemahlenem Mohn zubereiten und auf dem Boden verteilen.'),
  (3, 'Alle Zutaten der Quarkmasse cremig mixen, auf die Mohnmasse geben und glatt streichen.'),
  (4, 'Streuselteig darüber verteilen.'),
  (5, 'Kuchen im Ofen backen.')
) as v(step_number, instruction)
;

commit;


-- ===========================================================================
-- BLOCK B - 11 unvollstaendige Rezepte (Tag "unvollstaendig" in der Quelle)
-- ===========================================================================

begin;

--  1. Chili-Miso-Pilz-Pasta   (Chili-Miso-Pilz-Pasta.md)
--     Hinweis: in der Quelle als unvollstaendig markiert; prep_time GESCHAETZT, steht nicht in der Quelle; keine Mengenangaben
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Chili-Miso-Pilz-Pasta', 30, 2, false, true, false, null, false
  where not exists (select 1 from recipes where title = 'Chili-Miso-Pilz-Pasta')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Champignons'::text, null::numeric, null::text, 0::int, true),
    ('Olivenöl', null, null, 1, true),
    ('Butter', null, null, 2, true),
    ('Chiliflocken', null, null, 3, true),
    ('Knoblauch', null, null, 4, true),
    ('Pasta', null, null, 5, true),
    ('Miso', null, null, 6, true),
    ('Tomatenmark', null, null, 7, true),
    ('Milch', null, null, 8, true),
    ('Sahne', null, null, 9, true),
    ('Käse', null, null, 10, true),
    ('Petersilie', null, null, 11, true),
    ('Rote Chili', null, null, 12, true),
    ('Frühlingszwiebeln', null, null, 13, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Karamellisierte Pilze und Miso sind die Hauptdarsteller: nussig und voller Umami, dazu Chili, Knoblauch und Käse.'::text)
) as v(step_number, instruction)
;

--  2. Crispy Enoki mit Dill-Gurken-Dip   (Crispy Enoki mit Dill-Gurken-Dip.md)
--     Hinweis: in der Quelle als unvollstaendig markiert
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Crispy Enoki mit Dill-Gurken-Dip', 10, 2, false, true, false, null, false
  where not exists (select 1 from recipes where title = 'Crispy Enoki mit Dill-Gurken-Dip')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Mayonnaise'::text, 100::numeric, 'g'::text, 0::int, true),
    ('Cornichons', 15, 'g', 1, true),
    ('Jalapeños', 15, 'g', 2, true),
    ('Dill', 1, 'Handvoll', 3, true),
    ('Petersilie', 1, 'Handvoll', 4, true),
    ('Zitrone', 1, null, 5, true),
    ('Knoblauchzehe', 1, null, 6, true),
    ('Chilisauce (optional)', 5, 'ml', 7, false),
    ('Salz', null, null, 8, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Cornichons, Jalapeños und Kräuter fein hacken. Knoblauch reiben und alles unter die Mayonnaise mischen. Saft einer halben Zitrone zugeben, abschmecken, nach Wunsch die Chilisauce einrühren.'::text)
) as v(step_number, instruction)
;

--  3. High-Protein-Dönerchunks   (High-Protein-Dönerchunks.md)
--     Hinweis: in der Quelle als unvollstaendig markiert
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'High-Protein-Dönerchunks', 80, 4, true, true, false, null, false
  where not exists (select 1 from recipes where title = 'High-Protein-Dönerchunks')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Brühe (Pulver)'::text, 5::numeric, 'ml'::text, 0::int, true),
    ('Knoblauchpulver', 5, 'g', 1, true),
    ('Sojasauce', 15, 'ml', 2, true),
    ('Weizengluten (Menge fehlt)', null, null, 3, true),
    ('Sojamehl (Menge fehlt)', null, null, 4, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Alle Zutaten aus Schritt 1 in einem Standmixer zu einer homogenen Masse pürieren.'::text),
  (2, 'Mit Weizengluten und Sojamehl vermischen und mindestens 10 Minuten zu einem Teig verkneten.'),
  (3, 'Teig zu einer Rolle formen, längs halbieren, verdrehen und verknoten.'),
  (4, 'Alle Zutaten aus Schritt 3 in einen Topf mit kochendem Wasser geben, den Knoten darin ca. 40 Minuten garen und danach komplett auskühlen lassen.'),
  (5, 'Knoten in Chunks zerreißen und mit den Zutaten aus Schritt 4 mindestens 30 Minuten marinieren.'),
  (6, 'Chunks bei mittlerer Hitze in einer beschichteten Pfanne knusprig anbraten.')
) as v(step_number, instruction)
;

--  4. Maistortilla-Wraps   (Maistortilla-Wraps.md)
--     Hinweis: in der Quelle als unvollstaendig markiert; keine Mengenangaben
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Maistortilla-Wraps', 10, 2, true, true, true, null, false
  where not exists (select 1 from recipes where title = 'Maistortilla-Wraps')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Fertige Maistortillas (im Supermarkt auf „glutenfrei" prüfen)'::text, null::numeric, null::text, 0::int, true),
    ('Schwarze Bohnen', null, null, 1, true),
    ('Mais', null, null, 2, true),
    ('Avocado', null, null, 3, true),
    ('Salsa (siehe [[Mexikanische Salsa]])', null, null, 4, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Alle Zutaten auf den Tortillas verteilen und einrollen.'::text),
  (2, 'Schnelles Abendessen ganz ohne Kochen.')
) as v(step_number, instruction)
;

--  5. Mediterraner Gemüse-Eintopf   (Mediterraner Gemüse-Eintopf.md)
--     Hinweis: in der Quelle als unvollstaendig markiert; keine Mengenangaben
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Mediterraner Gemüse-Eintopf', 40, 4, true, true, true, null, false
  where not exists (select 1 from recipes where title = 'Mediterraner Gemüse-Eintopf')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Kichererbsen'::text, null::numeric, null::text, 0::int, true),
    ('Zucchini', null, null, 1, true),
    ('Paprika', null, null, 2, true),
    ('Tomaten', null, null, 3, true),
    ('Kartoffeln oder Reis als Beilage', null, null, 4, true),
    ('Kreuzkümmel', null, null, 5, true),
    ('Paprikapulver', null, null, 6, true),
    ('Zitrone', null, null, 7, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Alles zusammen ca. 25 Minuten köcheln lassen.'::text),
  (2, 'Mit Zitronensaft abschmecken.')
) as v(step_number, instruction)
;

--  6. Pad Thai mit Reisnudeln   (Pad Thai mit Reisnudeln.md)
--     Hinweis: in der Quelle als unvollstaendig markiert; keine Mengenangaben
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Pad Thai mit Reisnudeln', 30, 2, true, true, true, null, false
  where not exists (select 1 from recipes where title = 'Pad Thai mit Reisnudeln')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Reisnudeln'::text, null::numeric, null::text, 0::int, true),
    ('Karotten', null, null, 1, true),
    ('Frühlingszwiebeln', null, null, 2, true),
    ('Sojasprossen', null, null, 3, true),
    ('Tamari (glutenfreie Sojasauce)', null, null, 4, true),
    ('Limette', null, null, 5, true),
    ('Erdnussbutter', null, null, 6, true),
    ('Etwas brauner Zucker', null, null, 7, true),
    ('Geröstete Erdnüsse zum Topping', null, null, 8, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Nudeln nach Packungsanleitung zubereiten.'::text),
  (2, 'Gemüse anbraten.'),
  (3, 'Sauce unterrühren und alles vermengen.'),
  (4, 'Mit gerösteten Erdnüssen toppen.')
) as v(step_number, instruction)
;

--  7. Pilzrisotto   (Pilzrisotto.md)
--     Hinweis: in der Quelle als unvollstaendig markiert; keine Mengenangaben
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Pilzrisotto', 35, 2, true, true, true, null, false
  where not exists (select 1 from recipes where title = 'Pilzrisotto')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Risottoreis'::text, null::numeric, null::text, 0::int, true),
    ('Champignons oder gemischte Pilze', null, null, 1, true),
    ('Gemüsebrühe', null, null, 2, true),
    ('Zwiebel', null, null, 3, true),
    ('Knoblauch', null, null, 4, true),
    ('Etwas Pflanzenmargarine', null, null, 5, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Reis anschwitzen.'::text),
  (2, 'Nach und nach heiße Brühe zugeben und rühren, bis das Risotto cremig ist.'),
  (3, 'Pilze separat anbraten und unterheben.')
) as v(step_number, instruction)
;

--  8. Ratatouille mit Ofenkartoffeln   (Ratatouille mit Ofenkartoffeln.md)
--     Hinweis: in der Quelle als unvollstaendig markiert; keine Mengenangaben
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Ratatouille mit Ofenkartoffeln', 55, 4, true, true, true, null, false
  where not exists (select 1 from recipes where title = 'Ratatouille mit Ofenkartoffeln')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Aubergine'::text, null::numeric, null::text, 0::int, true),
    ('Zucchini', null, null, 1, true),
    ('Paprika', null, null, 2, true),
    ('Tomaten', null, null, 3, true),
    ('Zwiebel', null, null, 4, true),
    ('Kartoffeln', null, null, 5, true),
    ('Kräuter der Provence', null, null, 6, true),
    ('Olivenöl', null, null, 7, true),
    ('Knoblauch', null, null, 8, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Gemüse in Würfel schneiden.'::text),
  (2, 'Mit Kräutern und Öl im Ofen ca. 35 Minuten schmoren.'),
  (3, 'Kartoffeln separat backen oder kochen.')
) as v(step_number, instruction)
;

--  9. Schoko-Bananen-Torte mit Stracciatellacreme   (Schoko-Bananen-Torte mit Stracciatellacreme.md)
--     Hinweis: in der Quelle als unvollstaendig markiert
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Schoko-Bananen-Torte mit Stracciatellacreme', 70, 12, false, false, false, null, false
  where not exists (select 1 from recipes where title = 'Schoko-Bananen-Torte mit Stracciatellacreme')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Speisestärke'::text, 30::numeric, 'g'::text, 0::int, true),
    ('Backpulver', 5, 'g', 1, true),
    ('Backkakao', 10, 'g', 2, true),
    ('Sahne', 300, 'g', 3, true),
    ('Magerquark', 300, 'g', 4, true),
    ('Doppelrahmfrischkäse', 150, 'g', 5, true),
    ('Zucker', 15, 'g', 6, true),
    ('Vanilleextrakt', 5, 'ml', 7, true),
    ('Schokoladenraspel', 50, 'g', 8, true),
    ('Bananen', 3, null, 9, true),
    ('Butter', 60, 'g', 10, true),
    ('Zartbitterschokolade', 200, 'g', 11, true),
    ('Backkakao zum Bestäuben', null, null, 12, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Den noch warmen Biskuitboden einmal durchschneiden, sodass zwei Böden entstehen, und gut auskühlen lassen.'::text),
  (2, 'Bananen schälen, horizontal halbieren und auf dem unteren Tortenboden verteilen, sodass er ganz bedeckt ist.'),
  (3, 'Tortenring um den Boden legen und die Creme darauf verteilen.'),
  (4, 'Den zweiten Boden aufsetzen und die Torte 30 Minuten kühlen.'),
  (5, 'Schokolade in Stücken zerkleinern (Mixtopf: 10 Sekunden, Stufe 8).'),
  (6, 'Butter zugeben und schmelzen (5 Minuten, 50 °C, Stufe 1).'),
  (7, 'Schokoladenguss über die Torte geben, anziehen lassen und mit Kakao bestäubt servieren.')
) as v(step_number, instruction)
;

-- 10. Spargelrisotto   (Spargelrisotto.md)
--     Hinweis: in der Quelle als unvollstaendig markiert; prep_time GESCHAETZT, steht nicht in der Quelle; keine Mengenangaben
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Spargelrisotto', 30, 2, false, true, false, null, false
  where not exists (select 1 from recipes where title = 'Spargelrisotto')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Spargel'::text, null::numeric, null::text, 0::int, true),
    ('Wasser', null, null, 1, true),
    ('Salz', null, null, 2, true),
    ('Risottoreis', null, null, 3, true),
    ('Weißwein', null, null, 4, true),
    ('Butter', null, null, 5, true),
    ('Parmesan', null, null, 6, true),
    ('Pfeffer', null, null, 7, true),
    ('Essig', null, null, 8, true),
    ('Brühe', null, null, 9, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Wenn du nicht sicher bist, ob der Spargel gar ist: einen herausnehmen, ein Stück abschneiden und probieren.'::text),
  (2, 'Die Spargelspitzen lassen sich im heißen Sud kurz wieder aufwärmen.')
) as v(step_number, instruction)
;

-- 11. Vegane Reispfanne mit Erdnusssauce   (Vegane Reispfanne mit Erdnusssauce.md)
--     Hinweis: in der Quelle als unvollstaendig markiert; keine Mengenangaben
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Vegane Reispfanne mit Erdnusssauce', 35, 2, true, true, true, null, false
  where not exists (select 1 from recipes where title = 'Vegane Reispfanne mit Erdnusssauce')
  returning id
)
, z as (
  insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
  select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
  from r cross join (values
    ('Reis (Basmati oder Jasmin)'::text, null::numeric, null::text, 0::int, true),
    ('Brokkoli', null, null, 1, true),
    ('Karotten', null, null, 2, true),
    ('Paprika', null, null, 3, true),
    ('Erdnussbutter', null, null, 4, true),
    ('Tamari (glutenfreie Sojasauce)', null, null, 5, true),
    ('Limette', null, null, 6, true),
    ('Ingwer', null, null, 7, true),
    ('Knoblauch', null, null, 8, true)
  ) as v(name, amount, unit, sort_order, is_required)
)
insert into recipe_steps (recipe_id, step_number, instruction)
select r.id, v.step_number::int, v.instruction::text
from r cross join (values
  (1::int, 'Gemüse anbraten.'::text),
  (2, 'Sauce aus Erdnussbutter, Tamari, Limette und Wasser andicken.'),
  (3, 'Mit Reis servieren.')
) as v(step_number, instruction)
;

commit;


-- ===========================================================================
-- BLOCK C - Boeuf Bourguignon, ohne Zubereitungsschritte
-- Die Quellnotiz enthaelt nur Zutaten. Ein solches Rezept liesse sich ueber
-- das App-Formular nicht anlegen. Nur ausfuehren, wenn das gewollt ist.
-- ===========================================================================

-- begin;

--  1. Bœuf Bourguignon   (Boeuf Bourguignon.md)
--     Hinweis: in der Quelle als unvollstaendig markiert; KEINE Zubereitungsschritte
with r as (
  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)
  select 'Bœuf Bourguignon', 180, 6, false, false, false, null, false
  where not exists (select 1 from recipes where title = 'Bœuf Bourguignon')
  returning id
)
insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)
select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean
from r cross join (values
  ('natives Olivenöl extra'::text, 15::numeric, 'ml'::text, 0::int, true),
  ('Speck', 170, 'g', 1, true),
  ('Rinderbrust ohne Fett', 1.4, 'kg', 2, true),
  ('große Karotte', 1, null, 3, true),
  ('große weiße Zwiebel', 1, null, 4, true),
  ('Knoblauchzehen', 6, null, 5, true),
  ('grobes Salz', 1, 'Prise', 6, true),
  ('gemahlener Pfeffer', 1, 'Prise', 7, true),
  ('Mehl', 15, 'g', 8, true),
  ('kleine Perlzwiebeln (optional)', 12, null, 9, false),
  ('Rotwein (z. B. Merlot, Pinot Noir oder Chianti)', 720, 'ml', 10, true),
  ('Rinderbrühe', 480, 'ml', 11, true),
  ('Tomatenmark', 30, 'g', 12, true),
  ('Rinderbrühwürfel', 1, null, 13, true),
  ('Thymian', 2, 'g', 14, true),
  ('Petersilie', 10, 'g', 15, true),
  ('Lorbeerblätter', 2, null, 16, true),
  ('kleine weiße oder braune Champignons', 450, 'g', 17, true),
  ('Butter', 30, 'g', 18, true)
) as v(name, amount, unit, sort_order, is_required)
;

-- commit;


-- ===========================================================================
-- Kontrolle nach dem Import
-- ===========================================================================
-- select count(*) from recipes;
-- select r.title, count(distinct i.id) as zutaten, count(distinct s.id) as schritte
-- from recipes r
-- left join ingredients i on i.recipe_id = r.id
-- left join recipe_steps s on s.recipe_id = r.id
-- group by r.title order by r.title;
