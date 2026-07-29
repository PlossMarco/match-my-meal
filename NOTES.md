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

### 3. Datenschutzerklärung ist im UI eine Attrappe
[ProfileScreen.tsx:39](app/screens/ProfileScreen.tsx#L39) zeigt
`Alert.alert('Datenschutz & Impressum', 'Inhalt folgt demnächst.')`.
Der Text liegt aber schon als [PRIVACY_POLICY.md](PRIVACY_POLICY.md) vor –
er ist nur nirgends angebunden.

Das ist kein Schönheitsfehler:
- Google Play verlangt eine **öffentlich erreichbare URL** zur
  Datenschutzerklärung im Store-Listing.
- **Health Connect verschärft das**: Apps, die Gesundheitsdaten lesen, werden
  ohne verlinkte Policy im Review abgelehnt.

To-do: Policy irgendwo hosten (GitHub Pages o.ä.), URL im Play-Console-Listing
eintragen und im ProfileScreen verlinken statt des Platzhalters.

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

### 6. Health Connect im Testbuild ungeprüft
[useHealthData.android.ts](app/hooks/useHealthData.android.ts) fordert
Berechtigungen zur Laufzeit an. Health Connect ist ab Android 14 Systemmodul,
darunter muss es als App aus dem Play Store installiert sein. Auf älteren
Testgeräten schlägt der Zugriff also still fehl – der Hook fängt das ab, aber
die Aktivitätsvorschläge bleiben dann leer. Nicht als Bug melden lassen.

---

## 🟢 Erledigt / Hintergrundwissen

### 7. Erster Build scheiterte an `react-native-view-overflow`
Build `6b5f3b2e` lief nach ~2 h Wartezeit in einen Gradle-Fehler. Ursache war
`react-native-view-overflow@0.0.5` (letzte Veröffentlichung 2018):

- `jcenter()` – Repository wurde 2021 abgeschaltet, löst nicht mehr auf
- `implementation 'com.facebook.react:react-native:+'` – dieses Maven-Artefakt
  heißt seit RN 0.71 `react-android`; das `+` greift ins Leere
- Android Gradle Plugin 3.1.0, `minSdkVersion 16`, kein `namespace`
  (seit AGP 8 Pflicht)

Das Paket wurde **nirgends im Code verwendet** und ist entfernt. Lehre: alte,
unmaintainte RN-Module kippen den Build lange bevor sie zur Laufzeit stören.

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
