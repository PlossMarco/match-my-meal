# -*- coding: utf-8 -*-
"""Erzeugt das Import-SQL aus D:\\Rezepte_Export\\rezepte_export.json.

Korrigiert dabei die Exportfehler, die beim Abgleich mit quellen/*.md gefunden wurden:
  1. Pizzateig + Crispy Enoki: Zutaten fehlten komplett (Ueberschrift "## Zutaten (...)"
     wurde vom Exporter nicht erkannt) -> aus der Quellnotiz nachgetragen.
  2. 5 Zutatennamen mit unbalancierten Klammern (Komma-Split hat den Namen zerrissen)
     -> name + prep_note wieder zusammengefuegt.
  3. 4 Bruchmengen (1/2, 1/4) wurden nicht geparst -> amount/unit gesetzt.
  4. "Tahini-Dressing: Tahini" -> vollstaendige Zeile als Name.
"""
import json, re, os, io, sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

SRC = r'D:\Rezepte_Export'
OUT = r'c:\Users\Home\rezept-app\db\import_rezepte_2026-08-01.sql'

UNITS = ('g', 'ml', 'kg', 'l', 'Prise', 'Bund', 'Scheiben', 'Handvoll', 'EL', 'TL')


def parse_ingredient_line(line, sort_order):
    """Bildet die Konventionen des Exporters nach (siehe raw-Felder im JSON)."""
    raw = line.strip().lstrip('- ').strip()
    is_required = '(optional)' not in raw.lower()
    rest = raw
    prep = None
    m = re.match(r'^([\d]+(?:[.,]\d+)?)\s+(.*)$', rest)
    amount, unit = None, None
    if m:
        amount = float(m.group(1).replace(',', '.'))
        rest = m.group(2)
        for u in UNITS:
            if rest.startswith(u + ' '):
                unit = u
                rest = rest[len(u) + 1:]
                break
    if ', ' in rest:
        name, prep = rest.split(', ', 1)
    else:
        name = rest
    return {
        'sort_order': sort_order, 'name': name.strip(), 'prep_note': prep,
        'amount': amount, 'unit': unit, 'is_required': is_required, 'raw': raw,
    }


def recover_from_note(source_file, heading_re, stop_re=None):
    txt = open(os.path.join(SRC, 'quellen', source_file), encoding='utf-8').read()
    de = txt.split('# English')[0]
    lines, collecting, out = de.split('\n'), False, []
    for line in lines:
        h = re.match(r'^##\s+(.*)', line)
        if h:
            collecting = bool(re.match(heading_re, h.group(1)))
            continue
        if collecting and re.match(r'^\s*-\s+\S', line):
            out.append(parse_ingredient_line(line, len(out)))
    return out


data = json.load(open(os.path.join(SRC, 'rezepte_export.json'), encoding='utf-8'))
recipes = data['recipes']
by_title = {r['title']: r for r in recipes}
fixes = []

# --- Fix 1: fehlende Zutatenbloecke nachtragen -------------------------------
# Pizzateig: die Notiz hat zwei Saetze (8 bzw. 4 Teiglinge). servings = 8 -> 8er-Satz.
pt = by_title['Pizzateig']
pt['ingredients'] = recover_from_note('Pizzateig.md', r'Zutaten \(8 Teiglinge\)')
fixes.append(('Pizzateig', '%d Zutaten aus der Quellnotiz nachgetragen (8-Teiglinge-Satz)' % len(pt['ingredients'])))

ce = by_title['Crispy Enoki mit Dill-Gurken-Dip']
ce['ingredients'] = recover_from_note('Crispy Enoki mit Dill-Gurken-Dip.md', r'Zutaten \(Dill-Gurken-Dip\)')
fixes.append(('Crispy Enoki mit Dill-Gurken-Dip', '%d Zutaten aus der Quellnotiz nachgetragen' % len(ce['ingredients'])))

# --- Fix 2: zerrissene Namen wieder zusammensetzen ---------------------------
for r in recipes:
    for i in r['ingredients']:
        if i['name'].count('(') != i['name'].count(')') and i['prep_note']:
            # Dezimalkomma (z. B. "Frischkaese light (0,2 %)") ohne Leerzeichen zusammenfuegen
            sep = ',' if (i['name'][-1:].isdigit() and i['prep_note'][:1].isdigit()) else ', '
            neu = i['name'] + sep + i['prep_note']
            fixes.append((r['title'], '%r -> %r' % (i['name'], neu)))
            i['name'], i['prep_note'] = neu, None

# --- Fix 3: Bruchmengen ------------------------------------------------------
FRAC = {'1/2': 0.5, '1/4': 0.25, '1/3': 1 / 3, '3/4': 0.75}
for r in recipes:
    for i in r['ingredients']:
        if i['amount'] is None:
            m = re.match(r'^(1/2|1/4|1/3|3/4)\s+(.*)$', i['name'])
            if m:
                i['amount'] = FRAC[m.group(1)]
                rest = m.group(2)
                for u in UNITS:
                    if rest.startswith(u + ' '):
                        i['unit'], rest = u, rest[len(u) + 1:]
                        break
                fixes.append((r['title'], '%r -> amount=%s unit=%r name=%r' % (i['name'], i['amount'], i['unit'], rest)))
                i['name'] = rest

# --- Fix 4: Tahini-Dressing --------------------------------------------------
for r in recipes:
    for i in r['ingredients']:
        if i['name'] == 'Tahini-Dressing: Tahini':
            i['name'], i['prep_note'] = i['raw'], None
            fixes.append((r['title'], "'Tahini-Dressing: Tahini' -> vollstaendige Zeile"))

# --- Fix 5: prep_time-Schaetzung ---------------------------------------------
# recipes.prep_time ist NOT NULL. Diese beiden Notizen enthalten gar keine
# Zeitangabe; 30 Minuten sind aus den Zubereitungsschritten geschaetzt und
# stehen so nicht in der Quelle. Entscheidung des Users am 02.08.2026.
GESCHAETZT = {'Chili-Miso-Pilz-Pasta': 30, 'Spargelrisotto': 30}
for titel, minuten in GESCHAETZT.items():
    by_title[titel]['total_time_min'] = minuten
    by_title[titel]['prep_time_geschaetzt'] = True
    fixes.append((titel, 'prep_time = %d geschaetzt (Quelle hat keine Zeitangabe)' % minuten))

print('Korrekturen:')
for t, f in fixes:
    print('  %-38s %s' % (t[:38], f))
print()


# --- SQL-Erzeugung -----------------------------------------------------------
def q(s):
    """Stringliteral fuer Postgres."""
    return "'" + s.replace("'", "''") + "'"


def num(v):
    if v is None:
        return 'null'
    if abs(v - round(v)) < 1e-9:
        return str(int(round(v)))
    return ('%.4f' % v).rstrip('0')


def b(v):
    return 'true' if v else 'false'


def recipe_sql(r, idx):
    t = q(r['title'])
    L = []
    L.append('-- %2d. %s   (%s)' % (idx, r['title'], r['source_file']))
    notes = []
    if r['incomplete']:
        notes.append('in der Quelle als unvollstaendig markiert')
    if r.get('prep_time_geschaetzt'):
        notes.append('prep_time GESCHAETZT, steht nicht in der Quelle')
    if all(i['amount'] is None for i in r['ingredients']):
        notes.append('keine Mengenangaben')
    if not r['steps']:
        notes.append('KEINE Zubereitungsschritte')
    if notes:
        L.append('--     Hinweis: ' + '; '.join(notes))
    L.append('with r as (')
    L.append('  insert into recipes (title, prep_time, servings, vegan, vegetarian, gluten_free, created_by, is_user_recipe)')
    L.append('  select %s, %s, %s, %s, %s, %s, null, false' % (
        t, num(r['total_time_min']), num(r['servings']),
        b(r['vegan']), b(r['vegetarian']), b(r['gluten_free'])))
    L.append('  where not exists (select 1 from recipes where title = %s)' % t)
    L.append('  returning id')
    L.append(')')

    # Die erste Zeile jeder VALUES-Liste traegt explizite Casts. Sonst bestimmt
    # Postgres den Spaltentyp aus den Literalen - bei durchgehend NULL-Spalten
    # (Rezepte ohne Mengenangaben) waere das "text".
    ing_rows = []
    for n, i in enumerate(r['ingredients']):
        c = '::numeric' if n == 0 else ''
        ing_rows.append('  (%s%s, %s%s, %s%s, %d%s, %s)' % (
            q(i['name']), '::text' if n == 0 else '',
            num(i['amount']), c,
            q(i['unit']) if i['unit'] else 'null', '::text' if n == 0 else '',
            i['sort_order'], '::int' if n == 0 else '',
            b(i['is_required'])))
    step_rows = ['  (%d%s, %s%s)' % (n + 1, '::int' if n == 0 else '',
                                     q(s), '::text' if n == 0 else '')
                 for n, s in enumerate(r['steps'])]

    ing_block = [
        'insert into ingredients (recipe_id, name, amount, unit, sort_order, is_required)',
        'select r.id, v.name::text, v.amount::numeric, v.unit::text, v.sort_order::int, v.is_required::boolean',
        'from r cross join (values',
        ',\n'.join(ing_rows),
        ') as v(name, amount, unit, sort_order, is_required)',
    ]
    step_block = [
        'insert into recipe_steps (recipe_id, step_number, instruction)',
        'select r.id, v.step_number::int, v.instruction::text',
        'from r cross join (values',
        ',\n'.join(step_rows),
        ') as v(step_number, instruction)',
    ]

    if ing_rows and step_rows:
        L.append(', z as (')
        L.extend('\n'.join('  ' + ln for ln in x.split('\n')) for x in ing_block)
        L.append(')')
        L.extend(step_block)
    elif ing_rows:
        L.extend(ing_block)
    elif step_rows:
        L.extend(step_block)
    else:
        L.append('select 1 from r')
    L.append(';')
    return '\n'.join(L)


boeuf = by_title['Bœuf Bourguignon']
komplett = [r for r in recipes if not r['incomplete']]
unvollstaendig = [r for r in recipes if r['incomplete'] and r is not boeuf]

hdr = """-- Import der Obsidian-Rezeptsammlung (Export vom 01.08.2026)
-- Erzeugt aus D:\\Rezepte_Export\\rezepte_export.json, gegengeprueft gegen quellen/*.md.
-- Ausfuehren im Supabase SQL Editor (der Anon-Key darf keine oeffentlichen Rezepte anlegen).
--
-- Bloecke:
--   A  %d vollstaendige Rezepte
--   B  %d in der Quelle als unvollstaendig markierte Rezepte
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

""" % (len(komplett), len(unvollstaendig))

parts = [hdr]
parts.append('-- ===========================================================================\n'
             '-- BLOCK A - %d vollstaendige Rezepte\n'
             '-- ===========================================================================\n\nbegin;\n' % len(komplett))
for n, r in enumerate(komplett, 1):
    parts.append(recipe_sql(r, n) + '\n')
parts.append('commit;\n\n')

parts.append('-- ===========================================================================\n'
             '-- BLOCK B - %d unvollstaendige Rezepte (Tag "unvollstaendig" in der Quelle)\n'
             '-- ===========================================================================\n\nbegin;\n' % len(unvollstaendig))
for n, r in enumerate(unvollstaendig, 1):
    parts.append(recipe_sql(r, n) + '\n')
parts.append('commit;\n\n')

parts.append('-- ===========================================================================\n'
             '-- BLOCK C - Boeuf Bourguignon, ohne Zubereitungsschritte\n'
             '-- Die Quellnotiz enthaelt nur Zutaten. Ein solches Rezept liesse sich ueber\n'
             '-- das App-Formular nicht anlegen. Nur ausfuehren, wenn das gewollt ist.\n'
             '-- ===========================================================================\n\n-- begin;\n')
parts.append(recipe_sql(boeuf, 1) + '\n')
parts.append('-- commit;\n\n')

parts.append("""-- ===========================================================================
-- Kontrolle nach dem Import
-- ===========================================================================
-- select count(*) from recipes;
-- select r.title, count(distinct i.id) as zutaten, count(distinct s.id) as schritte
-- from recipes r
-- left join ingredients i on i.recipe_id = r.id
-- left join recipe_steps s on s.recipe_id = r.id
-- group by r.title order by r.title;
""")

os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, 'w', encoding='utf-8', newline='\n').write('\n'.join(parts))

print('Block A: %d Rezepte, %d Zutaten, %d Schritte' % (
    len(komplett), sum(len(r['ingredients']) for r in komplett), sum(len(r['steps']) for r in komplett)))
print('Block B: %d Rezepte, %d Zutaten, %d Schritte' % (
    len(unvollstaendig), sum(len(r['ingredients']) for r in unvollstaendig), sum(len(r['steps']) for r in unvollstaendig)))
print('Block C: 1 Rezept, %d Zutaten, %d Schritte' % (len(boeuf['ingredients']), len(boeuf['steps'])))
print('gesamt:  %d Rezepte, %d Zutaten, %d Schritte' % (
    len(recipes), sum(len(r['ingredients']) for r in recipes), sum(len(r['steps']) for r in recipes)))
print('->', OUT)
