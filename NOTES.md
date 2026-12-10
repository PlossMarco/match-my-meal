# Notizen – offene Punkte & Fallstricke

Stand: 2026-07-29. Gesammelt beim Erstellen des ersten Android-Testbuilds.
Reihenfolge = Dringlichkeit.

---

## 🔴 Blocker vor einem Store-Release

### 1. `production`-Environment auf EAS ist komplett leer
`eas env:list production` liefert **keine einzige Variable**. Ein Store-Build
startet damit ohne Supabase-URL und ohne Anon-Key – die App käme hoch, aber
ohne Backend.

Vor dem ersten Production-Build nachziehen:
```
eas env:create --name EXPO_PUBLIC_SUPABASE_URL --value <url> --environment production --visibility plaintext
eas env:create --name EXPO_PUBLIC_SUPABASE_KEY --value <anon-key> --environment production --visibility plaintext
eas env:create --name EXPO_PUBLIC_REVENUECAT_API_KEY --value <PROD-key> --environment production --visibility sensitive
```
Achtung: In `preview` liegt aktuell ein **RevenueCat-Testkey**
(`test_qPjgiEK…`). Für production gehört dort der echte Key hin.

### 2. `EXPO_PUBLIC_TEST_MODE` darf niemals nach production
Siehe [usePurchases.ts](app/hooks/usePurchases.ts) – ist die Variable `"true"`,
wird `isPro` hart auf `true` gesetzt und **alle Free-Limits fallen weg**.

Sie ist bewusst nur im EAS-Environment `preview` gesetzt, nicht in
`production`. Vor jedem Store-Build gegenprüfen:
```
eas env:list production      # EXPO_PUBLIC_TEST_MODE darf hier NICHT auftauchen
```
Wenn die Testphase vorbei ist, am saubersten ganz entfernen:
`eas env:delete --name EXPO_PUBLIC_TEST_MODE --environment preview`

### 3. Datenschutz & Impressum – teilweise erledigt

**Erledigt:** Der Platzhalter-Alert im ProfileScreen ist raus. Es gibt jetzt
einen echten [LegalScreen](app/screens/LegalScreen.tsx) mit Tabs für
Datenschutz und Impressum. Inhalt liegt als typisiertes Modul in
[legalContent.ts](app/lib/legalContent.ts) – bewusst kein Markdown-Renderer,
um keine neue Dependency zu ziehen.

**Erledigt:** Die Policy deckte **Gesundheitsdaten überhaupt nicht ab**,
obwohl die App Schritte und Aktivkalorien liest. Das wäre im Play-Review ein
sicherer Ablehnungsgrund gewesen. Neuer Abschnitt 4 in
[PRIVACY_POLICY.md](PRIVACY_POLICY.md) benennt jetzt Datenarten, Zweck,
Rechtsgrundlage (Art. 9 Abs. 2 lit. a DSGVO – Gesundheitsdaten brauchen
ausdrückliche Einwilligung, nicht nur Art. 6) und Widerrufsweg.

Inhaltlich verifiziert, nicht behauptet: Die Hooks lesen ausschließlich
`Steps` und `ActiveCaloriesBurned`, rein lesend, und enthalten **keinen
Server-Upload**. Die Zusage „verlässt dein Gerät nicht" stimmt also.

#### Offen – zwei Punkte

**a) Zwei Fassungen müssen synchron bleiben.**
[PRIVACY_POLICY.md](PRIVACY_POLICY.md) ist die Fassung zum Hosten,
[legalContent.ts](app/lib/legalContent.ts) die für die App. Bei Änderungen
immer beide anfassen – sonst driften sie auseinander.

**b) Das Impressum ist unvollständig, und das lässt sich nicht raten.**
§ 5 TMG verlangt eine **ladungsfähige Anschrift** (Straße, Hausnummer, PLZ,
Ort). Hinterlegt ist bisher nur „Marco Ploss, Deutschland“. Eine Adresse habe
ich bewusst **nicht erfunden** – die musst du selbst in
[legalContent.ts](app/lib/legalContent.ts) (`imprint`) und
[PRIVACY_POLICY.md](PRIVACY_POLICY.md) eintragen.

Bei einer App mit Abo-Modell ist das kein Formalismus: Ein fehlendes
Impressum ist in Deutschland abmahnfähig. Wenn du deine Privatanschrift nicht
öffentlich machen willst, ist eine ladungsfähige Geschäftsadresse
(Impressumsservice) der übliche Weg.

**c) Für das Play-Store-Listing fehlt weiterhin eine öffentliche URL.**
Der In-App-Screen genügt Google nicht – die Play Console verlangt einen
erreichbaren Link. Policy z. B. über GitHub Pages hosten und die URL im
Listing eintragen.

---

## 🔴 Serverseitige Blocker (Supabase) – vor dem Verteilen klären

Diese drei hängen **nicht** am Build. Ein neuer APK ändert daran nichts, sie
müssen im Supabase-Dashboard behoben werden.

### A. ~~RLS-Endlosrekursion~~ – behoben am 01.08.2026 ✅

**Verifiziert:** `groups` → HTTP 206, `group_members` → HTTP 200, beides mit
echtem eingeloggtem Nutzer. Der Lookup per `invite_code` funktioniert, der
Ablauf „einer legt die Gruppe an, alle anderen treten per Code bei" ist
einsatzbereit.

Ursache war `group_members_select`: eine SELECT-Policy **auf** `group_members`,
die `group_members` abfragte. Ersetzt durch die bereits vorhandene
`SECURITY DEFINER`-Funktion `get_my_group_ids()`, die RLS beim Nachschlagen
umgeht. Dasselbe Muster steckte in `groups_select`.

Hintergrund: Es existierten **zwei konkurrierende Policy-Sätze** – deutsch
benannte (korrekt, funktionsbasiert) und englisch benannte (rekursiv).
Postgres wertet alle permissiven Policies aus, der eine kaputte reichte.

#### ⚠️ Bewusst offen gelassen: `groups_select` ist zu weit

Die Policy enthält weiterhin `or archived_at is null`. Damit kann **jeder
eingeloggte Nutzer alle nicht archivierten Gruppen lesen – inklusive
`invite_code`** und sich so in fremde Gruppen einladen. Nachgewiesen: Ein
Account ohne jede Mitgliedschaft sah beide bestehenden Gruppen mit Codes.

Die Klausel ist **tragend**: [useGroups.ts:92-96](app/hooks/useGroups.ts#L92-L96)
sucht die Gruppe per `invite_code`, bevor man Mitglied ist. Ohne sie
funktioniert das Beitreten nicht mehr.

**Vor dem Store-Release ersetzen** durch eine `SECURITY DEFINER`-RPC, die
Lookup und Insert serverseitig erledigt – dann kann `groups_select` auf
Mitglieder und Ersteller eingeengt werden:

```sql
create or replace function public.join_group_by_code(code text)
returns uuid language plpgsql security definer
set search_path = public as $$
declare _gid uuid;
begin
  select id into _gid from groups
   where invite_code = upper(trim(code)) and archived_at is null;
  if _gid is null then return null; end if;
  insert into group_members (group_id, user_id)
  values (_gid, auth.uid()) on conflict do nothing;
  return _gid;
end; $$;
```

Braucht eine App-Änderung in `joinByCode` und damit einen neuen Build.

<details>
<summary>Ursprüngliche Fehlerbeschreibung (historisch)</summary>

### A-alt. RLS-Endlosrekursion bricht das komplette Gruppen-Feature

Jede Abfrage auf `groups` liefert HTTP 500:

```
42P17: infinite recursion detected in policy for relation "group_members"
```

Die Policy auf `group_members` referenziert beim Prüfen wieder `group_members`.
Nachweis (Anon-Key genügt):

```
curl "$SUPABASE_URL/rest/v1/groups?select=id" -H "apikey: $ANON_KEY"
```

**Fix:** Mitgliedsprüfung in eine `SECURITY DEFINER`-Funktion auslagern, die
RLS beim Nachschlagen umgeht und damit die Schleife bricht:

```sql
create or replace function public.is_group_member(gid uuid)
returns boolean language sql security definer stable
set search_path = public as $$
  select exists (
    select 1 from group_members
    where group_id = gid and user_id = auth.uid()
  );
$$;
```

Die rekursive Policy dann auf `using (public.is_group_member(group_id))`
umstellen. `set search_path = public` ist Pflicht – ohne das lässt sich eine
`SECURITY DEFINER`-Funktion über einen manipulierten Suchpfad aushebeln.

Vorhandene Policies zuerst ansehen:
```sql
select tablename, policyname, cmd, qual, with_check
from pg_policies
where schemaname='public' and tablename in ('groups','group_members');
```

**Schema-Notiz:** `group_members` hat **keine** `id`-Spalte – die Spalten sind
`group_id, user_id, joined_at, suspended_at`.

</details>

**Folgearbeit:** Jetzt, wo RLS sauber ist, kann der Workaround in
[useGroups.ts:68](app/hooks/useGroups.ts#L68) vermutlich weg (das `insert`
verzichtet dort bewusst auf `.select()`, weil die SELECT-Policy danach
fehlschlug). Vor dem Entfernen einmal testen.

### B. ~~Registrierung scheitert~~ – funktioniert, war ein Fehlalarm

**Ende geprüft und in Ordnung.** Ein echter Registrierungsdurchlauf gegen die
Produktivdatenbank ergab: `signUp` → HTTP 200 **mit Session**, der
`profiles`-Insert danach → HTTP 201. Kein Blocker.

Der Fehlalarm entstand, weil ich `mailer_autoconfirm` aus
`GET /auth/v1/settings` als Beleg genommen habe. Das Feld stand auf `false`,
obwohl die Bestätigung im Dashboard bereits abgeschaltet war – **es bildet die
Einstellung nicht zuverlässig ab.**

**Lehre:** Verhalten testen, nicht Indikatoren interpretieren. Der
aussagekräftige Test ist ein echter `signUp`-Aufruf und die Frage, ob ein
`access_token` zurückkommt.

### C. `delete_own_account` ist kaputt – Account-Löschung funktioniert nicht

```
POST /rest/v1/rpc/delete_own_account
-> 42P01: relation "recipe_ratings" does not exist
```

Die Funktion referenziert `recipe_ratings`. Diese Tabelle existiert nicht –
die App benutzt durchgängig **`ratings`** (siehe
[useRating.ts:17](app/hooks/useRating.ts#L17)). Vermutlich wurde die Tabelle
irgendwann umbenannt und die Funktion nie nachgezogen.

**Warum das mehr ist als ein Bug:** Der Button „Account dauerhaft löschen“
([AccountScreen.tsx:93](app/screens/AccountScreen.tsx#L93)) läuft ins Leere,
und die Datenschutzerklärung sagt in Abschnitt 7 ausdrücklich zu, dass
Nutzer ihren Account jederzeit in der App löschen können. Solange die Funktion
defekt ist, ist diese Zusage nicht eingelöst – ein echtes DSGVO-Problem, kein
Schönheitsfehler.

**Fix – Quelltext zuerst ansehen:**
```sql
select prosrc from pg_proc where proname = 'delete_own_account';
```

Dabei zwei Dinge gleichzeitig prüfen:

1. `recipe_ratings` → **`ratings`** korrigieren, und schauen, ob weitere
   Tabellennamen darin veraltet sind.
2. **Die Funktion muss soft-deleten, nicht hart löschen.** Das Projekt nutzt
   Soft Delete (bei Gruppen über `archived_at`, siehe
   [GroupDetailScreen.tsx:242](app/screens/GroupDetailScreen.tsx#L242) und den
   Filter in [useGroups.ts:32](app/hooks/useGroups.ts#L32)). Ein Account sollte
   demselben Muster folgen – markieren statt zerstören.

**Wichtig für die DSGVO-Zusage:** Abschnitt 5 der Datenschutzerklärung sagt,
dass nach der Löschung *innerhalb von 30 Tagen* alle personenbezogenen Daten
dauerhaft entfernt werden. Soft Delete allein erfüllt das **nicht** – es
braucht zusätzlich einen Job, der markierte Accounts nach spätestens 30 Tagen
endgültig purged. Sonst steht in der Policy eine Zusage, die technisch nie
eintritt.

#### Fertiges SQL (geprüft gegen die tatsächlich existierenden Tabellen)

```sql
alter table profiles add column if not exists archived_at timestamptz;

create or replace function public.delete_own_account()
returns void language plpgsql security definer
set search_path = public
as $$
declare _uid uuid;
begin
  _uid := auth.uid();
  if _uid is null then raise exception 'Not authenticated'; end if;

  update profiles
     set archived_at = now(),
         username    = 'geloescht_' || left(_uid::text, 8)
   where id = _uid;

  update auth.users set banned_until = 'infinity' where id = _uid;
end;
$$;

-- Ohne diesen Job ist die 30-Tage-Zusage aus Abschnitt 5 der Policy nicht erfuellt
create or replace function public.purge_archived_accounts()
returns integer language plpgsql security definer
set search_path = public as $$
declare _uid uuid; _n integer := 0;
begin
  for _uid in
    select id from profiles
    where archived_at is not null and archived_at < now() - interval '30 days'
  loop
    delete from recipe_comments          where user_id    = _uid;
    delete from ratings                  where user_id    = _uid;
    delete from swipes                   where user_id    = _uid;
    delete from user_recipe_preferences  where user_id    = _uid;
    delete from user_preferences         where user_id    = _uid;
    delete from pantry_items             where user_id    = _uid;
    delete from shopping_list_items      where user_id    = _uid;
    delete from comment_reports          where user_id    = _uid;
    delete from group_swipes             where user_id    = _uid;
    delete from group_members            where user_id    = _uid;
    delete from group_preferences        where user_id    = _uid;
    delete from recipes                  where created_by = _uid;
    delete from profiles                 where id         = _uid;
    delete from auth.users               where id         = _uid;
    _n := _n + 1;
  end loop;
  return _n;
end; $$;
```

Per Cron laufen lassen (Database → Cron bzw. `pg_cron`). **Vorher prüfen**, ob
`recipe_scores` und `user_preferences` wirklich eine `user_id`-Spalte haben –
das war von außen nicht einsehbar.

**App-Folgearbeit:** Archivierte Profile überall mit `.is('archived_at', null)`
filtern, analog zu [useGroups.ts:32](app/hooks/useGroups.ts#L32).

#### Nebenbefund: fehlende Tabellen brechen still

`recipe_versions` und `recipe_alternative_exclusions` existieren **nicht** in
der Datenbank, werden aber beschrieben – u. a. in
[CreateRecipeScreen.tsx:215](app/screens/CreateRecipeScreen.tsx#L215) und
[:268](app/screens/CreateRecipeScreen.tsx#L268). Beide Inserts prüfen ihren
Fehler nicht, scheitern also lautlos: Rezepte werden korrekt gespeichert,
Versionshistorie und Vegan-Ausschlüsse tun nichts. Entweder Tabellen anlegen
oder den toten Code entfernen – der jetzige Zustand täuscht Funktionalität vor.

#### Nebenbefund: toter Hard-Delete-Pfad
`deleteGroup` in [useGroups.ts:117-122](app/hooks/useGroups.ts#L117-L122)
löscht `group_swipes`, `group_preferences`, `group_members` und `groups`
unwiderruflich – im Widerspruch zum Soft-Delete-Konzept. Die Funktion wird
aktuell **nirgends aufgerufen**, ist also ungefährlich, aber eine Landmine für
den Nächsten, der sie verkabelt. Entweder entfernen oder auf `archived_at`
umstellen.

### D. ~~Nur 3 Rezepte, und die sind leer~~ – importiert am 02.08.2026 ✅

Die 42 Obsidian-Rezepte sind drin: **45 Rezepte** (42 neue + 3 alte Testzeilen),
**395 Zutaten**, **154 Schritte**. Ausgeführt wurden alle drei Blöcke inklusive
Bœuf Bourguignon. Details zum Ablauf unten, der ursprüngliche Befund war:

| Tabelle | Zeilen |
|---|---|
| `recipes` | 3 |
| `ingredients` | 0 |
| `recipe_steps` | 0 |

Die drei Rezepte haben weder Zutaten noch Zubereitungsschritte. Vor dem Test
Inhalte einspielen – am besten über die App, nicht von Hand (siehe Punkt 4
weiter unten zu den berechneten Nährwert-Flags).

#### Fertiges Import-SQL für die 42 Obsidian-Rezepte

[db/import_rezepte_2026-08-01.sql](db/import_rezepte_2026-08-01.sql) – erzeugt aus
`D:\Rezepte_Export\rezepte_export.json` mit
[db/gen_import_sql.py](db/gen_import_sql.py), im SQL-Editor auszuführen (der
Anon-Key darf keine öffentlichen Rezepte anlegen). Drei Blöcke, jeder in einer
eigenen Transaktion, Inserts idempotent über `where not exists (… title = …)`:

| Block | Inhalt | Rezepte | Zutaten | Schritte |
|---|---|---|---|---|
| A | vollständige Rezepte | 30 | 279 | 120 |
| B | in der Quelle als unvollständig markiert | 11 | 97 | 34 |
| C | Bœuf Bourguignon, **ohne Zubereitungsschritte** – auskommentiert | 1 | 19 | 0 |

Block C verletzt `validateRecipeContent`
([recipeValidation.ts:15](app/lib/recipeValidation.ts#L15)): das Rezept wäre über
das eigene App-Formular nicht anlegbar. Die Quellnotiz enthält wirklich keine
Schritte, geraten wird nichts – entweder Schritte ergänzen oder weglassen.

Beim Abgleich des Exports gegen die 42 Quellnotizen gefunden und im Generator
korrigiert (nicht in der Exportdatei – die bleibt unangetastet):

- **Pizzateig und Crispy Enoki hatten im Export gar keine Zutaten.** Der Exporter
  erkennt nur die Überschrift `## Zutaten`, diese beiden Notizen schreiben
  `## Zutaten (8 Teiglinge)` bzw. `## Zutaten (Dill-Gurken-Dip)`. 15 Zutaten aus
  den Notizen nachgetragen; bei Pizzateig der 8-Teiglinge-Satz, passend zu
  `portionen: 8`. Alle übrigen 40 Rezepte stimmen zeilengenau mit ihrer Notiz
  überein.
- Fünf Namen hatte der Komma-Split zerrissen, u. a. `Rotwein (z. B. Merlot` und
  `Frischkäse light (0` → wieder zusammengesetzt.
- Vier Bruchmengen (`1/2 Bund Petersilie`) waren als `amount: null` durchgelaufen
  → 0.5 bzw. 0.25 gesetzt.

Vor dem Ausführen zu klären:

- `prep_time` ist bei **Chili-Miso-Pilz-Pasta** und **Spargelrisotto** `null` –
  die Notizen enthalten keine Zeitangabe. Ist die Spalte `NOT NULL`, brechen
  genau diese beiden Inserts ab (Prüf-Query steht im Kopf der SQL-Datei).
- **Pizzateig bekommt `prep_time = 2180`** (20 min + 36 h Gare). Der Export
  rechnet bei `12–36 h` mit dem Maximum. Das Rezept fällt damit aus jedem
  `max_prep_time`-Filter heraus.
- Das vorhandene Testrezept **„Baked Oats Blueberry cheesecake"** ist inhaltlich
  dasselbe wie das importierte **„Baked Oats Blaubeer-Cheesecake"**. Die
  Titel-Prüfung greift bei unterschiedlicher Schreibweise nicht – die drei alten
  Testrezepte am besten vorher löschen.
- Zutaten aus mehrteiligen Rezepten verlieren ihre Bauteil-Überschrift
  (`**Mohnschicht**`), weil das Schema keine Gruppierung kennt. Im Mohn-Käsekuchen
  steht „Pck. Vanillepuddingpulver" dadurch zweimal untereinander.

Nicht gesetzt werden `description`, `image_url` und sämtliche Nährwert- und
Ernährungsflags außer `vegan`/`vegetarian`/`gluten_free` – sie laufen auf ihren
Spalten-Default. Grund siehe nächster Abschnitt.

#### RLS: die alten Policies laufen auf Rolle `public`

Beim Gegenprüfen nach dem Einschalten von RLS aufgefallen: der Anon-Key aus der
`.env` konnte weiterhin **alle 45 Rezepte und 154 Schritte** lesen. Grund sind
Policies aus der Anfangszeit für Rolle `public` – die schließt `anon` ein:

| Tabelle | Policy | Wirkung |
|---|---|---|
| `recipes` | „Rezepte sind öffentlich lesbar" | `select true` für anon |
| `recipe_steps` | „Jeder kann Schritte lesen" | `select true` für anon |
| `utensils` | „Utensilien sind öffentlich lesbar" | `select true` für anon |

Policies werden mit **ODER** verknüpft. Eine zusätzliche, engere Policy schließt
also nichts – die alte muss weg. `drop policy if exists` in
[db/rls_rezept_tabellen.sql](db/rls_rezept_tabellen.sql) traf nur die eigenen
Namen und ließ die fremden stehen.

[db/rls_altpolicies_entfernen.sql](db/rls_altpolicies_entfernen.sql) entfernt die
drei Lese-Policies plus fünf redundante Schreibregeln für `public`.

**Lehre für die restlichen Tabellen:** vor jedem „RLS ist jetzt an" einmal
`pg_policies` nach `roles = {public}` durchsehen.

Erledigt am 02.08.2026, gegengeprüft mit dem Anon-Key (alle 0 Zeilen):

| Datei | Tabellen |
|---|---|
| [db/rls_rezept_tabellen.sql](db/rls_rezept_tabellen.sql) | `recipes`, `ingredients`, `recipe_steps`, `utensils` |
| [db/rls_altpolicies_entfernen.sql](db/rls_altpolicies_entfernen.sql) | dieselben, alte `public`-Policies raus |
| [db/rls_profile_bewertungen.sql](db/rls_profile_bewertungen.sql) | `profiles`, `ratings`, `recipe_comments`, `recipe_scores` |

`recipe_scores` war tatsächlich eine View – sie läuft jetzt mit
`security_invoker = on`, und `anon` wurde das `select` entzogen (liefert 401).

**Noch ungeprüft:** `swipes`, `user_preferences`, `user_recipe_preferences`,
`pantry_items`, `shopping_list_items`, `comment_reports`, `ingredient_requests`,
`ingredient_alternatives`, `groups`, `group_members`, `group_preferences`,
`group_swipes`. Alle leer – von außen ist deshalb **nicht** messbar, ob sie zu
sind. Nur `pg_policies` gibt darüber Auskunft.

**Nebenwirkung:** seit die Policies auf `authenticated` stehen, lässt sich mit
dem Anon-Key nichts mehr zählen. Zeilenzahlen nur noch im SQL-Editor prüfen.

#### `ingredients` kann keine Rezeptzutaten speichern

Beim ersten Ausführen des Imports aufgeschlagen:
`ERROR: 42703: column "recipe_id" of relation "ingredients" does not exist`.

`public.ingredients` hat nur `id, name, unit, sort_order, is_required, is_vegan`
plus die acht Nährwert-Flags. **Weder `recipe_id` noch `amount`**, keine
Fremdschlüsselbeziehung zu `recipes`, keine Zwischentabelle.

Damit scheitert der Insert in
[CreateRecipeScreen.tsx:223](app/screens/CreateRecipeScreen.tsx#L223) seit jeher –
sein Fehler wird nicht geprüft, also lautlos. Die 0 Zeilen aus der Tabelle oben
sind kein Zufall: über die App wurde noch nie eine Zutat gespeichert. Gleiches
gilt für [EditRecipeScreen.tsx:271](app/screens/EditRecipeScreen.tsx#L271).
`recipe_steps` und `utensils` sind dagegen vollständig.

[db/fix_ingredients_schema.sql](db/fix_ingredients_schema.sql) ergänzt die beiden
Spalten samt FK (`on delete cascade`) und Index – am 02.08.2026 ausgeführt, seither
liegen 395 Zutaten in der Tabelle. Muss **vor** Import und RLS-Datei laufen, die
RLS-Policies referenzieren `ingredients.recipe_id` ebenfalls.

Die Tabelle hatte übrigens RLS an und **keine einzige Policy** – deshalb meldete
der Anon-Key auch nach dem Import noch 0 Zeilen, obwohl alles drin war. Zum
Zählen von außen taugt der Anon-Key nur, wenn die Policy-Lage bekannt ist.

Offen bleibt, wie die Tabelle in diesen Zustand kam. Die Spaltenliste
(`name, unit, is_vegan` + Flags) sieht der gedachten `ingredient_suggestions`
sehr ähnlich – gut möglich, dass beim Anlegen die falsche Definition erwischt
wurde. Vor weiteren Annahmen das echte Schema im Dashboard ansehen; per REST
lassen sich nur Spaltennamen erraten, nicht Typen, Defaults oder Constraints.

#### Nebenbefund: `ingredient_suggestions` existiert nicht

Zusätzlich zu `recipe_versions` und `recipe_alternative_exclusions` fehlen in der
Datenbank auch **`ingredient_suggestions`** und **`utensil_suggestions`** (per
REST geprüft, beide 404 „Could not find the table"). Damit ist mehr tot als
gedacht: die Zutaten-Autovervollständigung
([useIngredientSuggestions.ts:38](app/hooks/useIngredientSuggestions.ts#L38)), die
veganen Alternativen und vor allem die **Ableitung der Nährwert-Flags**
([CreateRecipeScreen.tsx:179](app/screens/CreateRecipeScreen.tsx#L179) setzt sie
per ODER über die Zutaten-Flags, die aus dieser Tabelle stammen).

Folge für den Import: die acht Nährwert-Flags und `ingredients.is_vegan` lassen
sich derzeit **überhaupt nicht** befüllen, weder von Hand noch abgeleitet. Alle
42 Rezepte kommen mit `high_protein = false` usw. in die DB. Sobald die Tabelle
existiert und gefüllt ist, nachziehen mit einem `update` über den Namensabgleich –
dieselbe Logik, die die App beim Speichern verwendet.

### D2. `.not('id','in', array)` bricht den Swipe nach dem ersten Like ✅ behoben

Gefunden am 02.08.2026, nachdem zwei Testnutzer je nur zwei bis drei Karten sahen.

`not()` erwartet **rohe PostgREST-Syntax**, dokumentiert in
`node_modules/@supabase/postgrest-js/src/PostgrestFilterBuilder.ts:1805`:
`.not('id', 'in', '(5,6,7)')` – mit Klammern. Übergibt man ein Array, baut die
Bibliothek `not.in.uuid1,uuid2`, und PostgREST antwortet mit **400**
(`PGRST100, unexpected "1" expecting "("`). Gegen die Live-API verifiziert.

Der Ablauf, der es so gut versteckt hat:

1. Frisch gestartet ist `excludedIds` leer, der kaputte Zweig wird übersprungen –
   die Abfrage geht durch, Karten erscheinen.
2. Beim ersten Like wächst `favoriteRecipeIds`
   ([SwipeScreen.tsx:37](app/screens/SwipeScreen.tsx#L37)), `excludedKey` ändert
   sich, `useRecipes` lädt neu.
3. Ab jetzt 400 bei **jeder** Abfrage. Betroffen war damit jeder Nutzer, der
   jemals etwas geliked oder ausgeblendet hatte.

Behoben in [useRecipes.ts:73](app/hooks/useRecipes.ts#L73) und
[useGroupRecipes.ts:130](app/hooks/useGroupRecipes.ts#L130) (dort zweimal).

Zwei Folgefunde, gleich mitbehoben:

- `setError` wurde nie zurückgesetzt. Einmal im Fehlerzustand blieb der
  SwipeScreen bis zum App-Neustart auf der Meldung stehen, auch wenn die
  nächste Abfrage wieder funktioniert hätte.
- [PreferencesContext.tsx:109](app/lib/PreferencesContext.tsx#L109) verwarf den
  Fehler des Upserts und setzte den lokalen State trotzdem. Präferenzen sahen
  gespeichert aus und waren beim nächsten Start wieder alt.
- [DietPreferencesScreen.tsx:74](app/screens/DietPreferencesScreen.tsx#L74)
  speicherte beim Ausschalten von „Zeit begrenzen" den Wert **120** statt 0.
  `useRecipes` filtert bei jedem Wert ungleich 0 – der Schalter zeigte „aus"
  und begrenzte weiter. Jetzt 0 = wirklich kein Limit.

**Alle vier brauchen einen neuen Build.** Ohne Build hilft nur, die
Ausschlusslisten leer zu halten (`swipes` und `user_recipe_preferences.hidden`).

### D3. ~~Der Swipe-Stapel lädt sich ständig neu~~ – behoben am 02.08.2026 ✅

Gemeldet und noch am selben Tag behoben.

Symptome:
- Detailansicht öffnen und zurück zum Swipen → das Rezept ist weg, der Stapel
  ist neu aufgebaut.
- Beim Swipen sieht man die darunterliegende Karte bereits – auch dort wird
  neu geladen, die Karte wechselt also unter der Hand.

Die Mechanik dahinter steckt in [useRecipes.ts](app/hooks/useRecipes.ts):

```js
useEffect(() => { loadRecipes(); }, [loadRecipes]);
```

`loadRecipes` ist ein `useCallback`, dessen Abhängigkeiten unter anderem
`excludedKey`, `offset` und `snapshotTimestamp` enthalten. Jede Änderung an
einer davon erzeugt eine neue Funktionsidentität, der Effekt feuert, und der
Aufruf ohne Argumente bedeutet `isLoadMore = false` → `setRecipes(weighted)`
**ersetzt den kompletten Stapel**, inklusive neuem `weightedShuffle`.

Zwei Auslöser reichen im Alltag völlig aus:

1. **Jeder Like.** `favoriteRecipeIds` wächst → `excludedKey` ändert sich →
   voller Neuaufbau. Das erklärt die springende Karte darunter.
2. **`loadMore`.** Es setzt `offset`, was wieder die Identität von
   `loadRecipes` ändert → der Effekt lädt Seite 2 und **ersetzt** damit die
   Liste, statt anzuhängen. Das eigentlich dafür gedachte
   `isLoadMore = true` läuft nur beim direkten Aufruf.

Dazu kam ein zweiter Auslöser, der die Rückkehr aus der Detailansicht erklärt:
`useFocusEffect` im SwipeScreen rief bedingungslos `reload(true)` auf und
erhöhte den `swiperKey`. Jeder Tab-Wechsel erzeugte damit einen neu gemischten
Stapel ab Karte 1.

**Umgesetzt:**

- `useRecipes` arbeitet jetzt mit `LoadMode` (`initial` / `refresh` / `more` /
  `newer`). `offset`, Snapshot und Ausschlussliste liegen in Refs und hängen
  nicht mehr an der Callback-Identität – nur echte Filteränderungen bauen den
  Stapel neu auf.
- `more` hängt an, statt zu ersetzen, und filtert dabei bereits geladene IDs
  heraus.
- Neu: `loadNewer()` holt ausschließlich Rezepte, die seit dem letzten Blick
  dazugekommen sind (`created_at > newestSeen`), und hängt sie hinten an. Damit
  bleibt die ursprüngliche Absicht erhalten – neue Rezepte müssen nicht warten,
  bis der Stapel leer ist – ohne die Position des Nutzers anzutasten.
- Der Fokus-Effekt entscheidet danach: Stapel durch → `reload`, mitten drin →
  `loadNewer`.
- Neuer Rückgabewert `generation`, zählt nur bei echtem Neuaufbau hoch. Der
  SwipeScreen setzt seinen Kartenindex daran zurück statt an der Array-Identität
  von `recipes`, die sich beim Anhängen ebenfalls ändert.
- Laufende Nummer je Abfrage: überholte Antworten werden verworfen, statt einen
  neueren Filterstand zu überschreiben.
- `id` als zweites Sortierkriterium. Alle 30 Rezepte aus Block A teilen sich
  ihren `created_at` (gleiche Transaktion) – ohne eindeutige Sortierung konnte
  Seite 2 Zeilen von Seite 1 wiederholen.

**Ungetestet.** Typprüfung läuft durch, der Ablauf im Gerät ist nicht
verifiziert – das gehört in die erste Testrunde nach dem Build.

### D4. Offen: ohne `expo-updates` ist jede Korrektur ein neuer Build

`expo-updates` ist nicht installiert, in der app.json fehlen `updates` und
`runtimeVersion`. Jede Änderung – auch eine einzeilige an einer JS-Datei –
bedeutet einen kompletten Build und eine neue Installationsrunde bei allen
Testern.

Einmal `expo-updates` nachrüsten (nativer Build nötig), danach reicht
`eas update`, und die Tester bekommen Änderungen beim nächsten App-Start.
Solange die Testphase läuft, zahlt sich das nach dem zweiten Fix aus.

### E. Aufzuräumen: Testaccount vom 01.08.2026

Beim Verifizieren angelegt und **nicht entfernt** – `delete_own_account` ist ja
defekt, und der Anon-Key darf `profiles` nicht direkt löschen.

- E-Mail: `claude-test-1785576458408@matchmymeal.app`
- User-ID: `363b3564-825e-4326-8086-91183b18737f`
- Username: `claudetest59160`

Löschen über Authentication → Users im Dashboard (entfernt bei gesetztem
`on delete cascade` auch die `profiles`-Zeile).

---

## 🟡 Testverteilung – was die Tester erwartet

### 4. Sideloaded APKs haben kein Play Billing
Ein per Link verteiltes APK kann **grundsätzlich keine In-App-Käufe**
abwickeln – Play Billing greift nur bei Installation über den Store. Ohne
Gegenmaßnahme wären Tester in eine Paywall gelaufen, die sich nicht einmal
freiwillig freikaufen lässt. Genau dafür existiert Punkt 2.

Auch nicht möglich: Premium an den Download-Link koppeln. Das APK ist eine
reine Datei ohne Account-Bezug, und `Purchases.configure()` läuft ohne
`appUserID` – jeder Tester bekommt eine anonyme Zufalls-ID, die sich im
RevenueCat-Dashboard nicht sinnvoll zuordnen lässt.

### 5. Free-Limits (greifen, sobald TEST_MODE weg ist)

| Limit | Stelle |
|---|---|
| max. 20 Favoriten | [SwipeScreen.tsx:53](app/screens/SwipeScreen.tsx#L53) |
| max. 1 selbst erstellte Gruppe | [GroupsScreen.tsx:34](app/screens/GroupsScreen.tsx#L34) |
| max. 3 eigene Rezepte | [CreateRecipeScreen.tsx:161](app/screens/CreateRecipeScreen.tsx#L161) |
| Vegan-Modus gesperrt | [RecipeDetailScreen.tsx:310](app/screens/RecipeDetailScreen.tsx#L310) |

Wichtig: Das Gruppenlimit betrifft nur das **Erstellen**. Das **Beitreten per
Code** ([GroupsScreen.tsx:47](app/screens/GroupsScreen.tsx#L47)) ist gar nicht
limitiert. Eine gemeinsame Gruppe funktioniert also auch im Free-Tier – einer
legt an, alle anderen treten mit dem Code bei.

### 5a. Installation der Test-APK
Sideloading muss man den Testern ansagen, sonst halten sie die App für kaputt:

1. Link im Browser öffnen, APK herunterladen
2. Android fragt nach **„Installation aus unbekannten Quellen"** – muss für den
   jeweiligen Browser erlaubt werden
3. Play Protect meldet beim Öffnen **„Unsichere App blockiert"** → über
   *Weitere Details* → *Trotzdem installieren*

Der EAS-Downloadlink **läuft am 15.08.2026 ab** (30 Tage ab Build). Danach ist
ein neuer Build nötig.

### 6. Health Connect im Testbuild ungeprüft
[useHealthData.android.ts](app/hooks/useHealthData.android.ts) fordert
Berechtigungen zur Laufzeit an. Health Connect ist ab Android 14 Systemmodul,
darunter muss es als App aus dem Play Store installiert sein. Auf älteren
Testgeräten schlägt der Zugriff also still fehl – der Hook fängt das ab, aber
die Aktivitätsvorschläge bleiben dann leer. Nicht als Bug melden lassen.

---

## 🟢 Erledigt / Hintergrundwissen

### 7. Android-Build scheiterte an `minSdkVersion` (Health Connect)
Die Builds `6b5f3b2e` und `686bfde4` scheiterten **beide** an derselben Zeile:

```
Execution failed for task ':app:processReleaseMainManifest'.
> Manifest merger failed : uses-sdk:minSdkVersion 24 cannot be smaller than
  version 26 declared in library [androidx.health.connect:connect-client]
```

`androidx.health.connect:connect-client` verlangt **API 26**, Expo SDK 54 setzt
standardmäßig **24**. Gelöst über `expo-build-properties` in
[app.json](app.json):

```json
["expo-build-properties", { "android": { "minSdkVersion": 26 } }]
```

Das ist der einzige saubere Weg – `android/` wird bei jedem Prebuild neu
erzeugt, Handbearbeitung dort ist zwecklos.

**Folge:** Die App läuft nicht mehr auf Android 7.x (API 24–25), sondern erst
ab Android 8.0. Praktisch irrelevant (Android 8+ deckt weit über 99 % der
aktiven Geräte ab) – aber es ist eine bewusste Entscheidung, keine Nebenwirkung.

#### Lehre für die nächste Fehlersuche
Meine erste Vermutung war `react-native-view-overflow@0.0.5` – abgeleitet aus
dessen Gradle-Datei (`jcenter()` abgeschaltet, AGP 3.1.0,
`com.facebook.react:react-native:+` existiert seit RN 0.71 nicht mehr). Das
war **falsch**: Build 1 scheiterte nachweislich schon am Manifest-Merger, das
Paket hat nie eine Rolle gespielt.

Statisch aus `node_modules` zu schließen kostete einen kompletten Build-Zyklus.
**Immer zuerst die echten Logs holen:**

```
eas build:view <id> --json | node -e "…logFiles[0]…"   # signierte URL
curl -s --compressed "<url>" -o log.txt                # Brotli! ohne --compressed nur Binaermuell
# Datei ist JSON-Lines, relevant ist das Feld .msg
```

Noch schneller geht die Gegenprobe lokal – braucht JDK 17, nicht das Java 8
aus dem PATH:

```
JAVA_HOME="/c/Program Files/Eclipse Adoptium/jdk-17.0.17.10-hotspot" \
  ./gradlew :app:processReleaseMainManifest --console=plain
```

`react-native-view-overflow` ist trotzdem draußen – es war ungenutzt und
tatsächlich veraltet. Nur eben nicht die Ursache.

### 8. `react-native-purchases` hat ebenfalls keinen `namespace`
Es deklariert noch das alte `package=`-Attribut im AndroidManifest. Aktuell
baut es trotzdem durch, ist aber der wahrscheinlichste Kandidat, wenn ein
künftiges SDK-Upgrade den Android-Build bricht. Beim nächsten Expo-Upgrade
zuerst dort schauen.

### 9. Android-Launcher-Icon war verzerrt
`adaptiveIcon.foregroundImage` zeigte auf `match-my-meal-symbol-reverse-3x.png`
(802×600, also nicht quadratisch). Umgestellt auf das quadratische
`match-my-meal-icon-android-3x.png` (600×600).

Prüfen lässt sich so etwas mit `npx expo-doctor` – läuft aktuell 18/18 grün.

### 10. `versionCode` wird jetzt remote verwaltet
In [eas.json](eas.json) steht `cli.appVersionSource: "remote"`. EAS zählt den
`versionCode` selbst hoch; er gehört **nicht** mehr per Hand in `app.json`.

### 11. Free-Tier-Warteschlange ist lang
Der erste Build wartete über 2 Stunden in der Queue, bevor er überhaupt
startete (die eigentliche Bauzeit lag bei ~12 Minuten). Builds für einen
Termin also nicht auf den letzten Drücker anstoßen.

### 12. Bewusst nicht eingecheckt
`Match My Meal — Styleguide (Pure).pdf` und `assets/Logo_varianten.zip` liegen
unversioniert im Projekt. Design-Quellmaterial, das nicht in den App-Bundle
gehört – bei Bedarf besser in einen Cloud-Ordner. `.vs/` wurde in
`.gitignore` aufgenommen.
