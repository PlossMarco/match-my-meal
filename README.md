# Match My Meal

Rezepte entdecken wie beim Dating: Karten nach rechts wischen für „lecker“, nach links für „nichts für mich“. Wer zusammen kocht, swipet in einer Gruppe, und die App zeigt die Rezepte, auf die sich alle einigen können.

**Stack:** React Native (Expo SDK 54), TypeScript (strict), Supabase (Postgres, Auth, Storage, Row Level Security)

## Funktionen

- **Swipe-Stapel** mit Filtern für Ernährungsweise, Zeitlimit und ausgeblendete Rezepte
- **Gruppen-Swipe:** mehrere Personen swipen denselben Pool, Treffer erscheinen als „Matches“
- **Ranking:** Score aus Durchschnittsbewertung (60 %) und Like-Quote (40 %), gedämpft durch einen Konfidenzfaktor, damit Rezepte mit wenigen Stimmen nicht sofort oben landen (`app/hooks/useRanking.ts`)
- **Eigene Rezepte anlegen** mit zweistufigem Bild-Upload in Supabase Storage und Validierung
- **Vorratskammer & Einkaufsliste:** zeigt Rezepte, die mit den vorhandenen Zutaten machbar sind
- **Kochmodus** Schritt für Schritt, Favoriten, Kommentare und Bewertungen
- **Health Connect / HealthKit**-Anbindung für Vorschläge passend zur Aktivität
- **In-App-Käufe** über RevenueCat

## Architektur

```
App.tsx            Navigation (Stack: Login ↔ Bottom Tabs), Context-Provider
app/screens/       ein Screen pro Datei
app/hooks/         Datenzugriff und Logik als Custom Hooks (useRecipes, useSwipe, useRanking, …)
app/lib/           Supabase-Client, Contexts, Cache, Validierung, Theme
app/types/         gemeinsame TypeScript-Typen
db/                SQL: RLS-Policies, Schema-Korrekturen, Rezept-Import
```

Die gesamte Datenhaltung läuft über Supabase. Der Client kennt nur den Anon-Key; welche Zeilen ein Nutzer lesen oder schreiben darf, entscheidet ausschließlich Row Level Security in der Datenbank.

## Lokal starten

```bash
npm install
# .env mit EXPO_PUBLIC_SUPABASE_URL und EXPO_PUBLIC_SUPABASE_KEY anlegen
npx expo start
```

## Status

In Entwicklung, interner Test auf Android. Entwicklungsnotizen und gelöste Fehler stehen in `NOTES.md`.

## Lizenz

© 2026 Marco Ploß. Alle Rechte vorbehalten. Der Code ist zur Ansicht öffentlich, aber nicht zur Weiterverwendung freigegeben, siehe [LICENSE](LICENSE).
