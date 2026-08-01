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

### A. RLS-Endlosrekursion bricht das komplette Gruppen-Feature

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

**Folgearbeit:** Ist RLS sauber, kann der Workaround in
[useGroups.ts:68](app/hooks/useGroups.ts#L68) weg (das `insert` verzichtet dort
bewusst auf `.select()`, weil die SELECT-Policy danach fehlschlug).

### B. Registrierung scheitert an aktiver E-Mail-Bestätigung

`GET /auth/v1/settings` liefert `mailer_autoconfirm: false`. Damit gibt
`signUp` **keine Session** zurück – [LoginScreen.tsx:48-57](app/screens/LoginScreen.tsx#L48-L57)
schreibt aber unmittelbar danach in `profiles`. Ohne Auth-Kontext greift
`auth.uid() = null`, RLS blockt, der Code zeigt einen Fehler und ruft
`signOut()`.

Mechanismus verifiziert, konkreter Fehlschlag **nicht** – dafür wäre ein
echter Testaccount nötig gewesen. Ein Registrierungsversuch klärt es.

- **Für die Testrunde:** Authentication → Providers → Email → „Confirm email"
  aus.
- **Für Produktion:** wieder einschalten und das Profil per Trigger auf
  `auth.users` anlegen, statt im Client. Dann hängt die Registrierung nicht
  mehr an einer Client-Session.

Unabhängig davon: Supabase' eingebauter Mailversand ist im Free-Tier auf
wenige Mails pro Stunde gedrosselt und landet häufig im Spam. Mehrere
gleichzeitige Registrierungen laufen da ohnehin dagegen.

### C. Nur 3 Rezepte in der Datenbank

Gezählt mit Anon-Key (`Prefer: count=exact`) – für eingeloggte Nutzer kann die
Zahl höher liegen, falls RLS mehr freigibt. Falls es wirklich 3 sind, ist die
App nach zwei Minuten Swipen leer.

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
