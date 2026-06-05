# CLAUDE.md – rezept-app

Kontext für Claude Code. Bitte schlank halten – jede Zeile wird in jeder Sitzung mitgelesen.

> **Expo-Docs:** Vor jeder Code-Änderung die versionierten Docs lesen: https://docs.expo.dev/versions/v54.0.0/

## Projekt
Mobile Rezept-App zum Verwalten und Entdecken von Rezepten.

## Tech-Stack
- **Sprache:** TypeScript (strict mode)
- **Framework:** React Native via Expo
- **Navigation:** React Navigation – Bottom Tabs (`@react-navigation/bottom-tabs`) + Native Stack (`@react-navigation/native-stack`), kein Expo Router
- **Backend/DB:** Supabase (Postgres + Auth + Storage)
- **Styling:** React Native `StyleSheet` (kein NativeWind / styled-components)
- **State:** React Context (`PreferencesContext`) + lokale `useState`/`useEffect` in Hooks

## Wichtige Befehle
- `npx expo start` – Dev-Server starten
- `npx expo start --clear` – mit geleertem Cache starten
- `npx tsc --noEmit` – Typprüfung ohne Build
- `npx expo run:android` / `npx expo run:ios` – native Builds lokal

## Projektstruktur
- `App.tsx` – Root: NavigationContainer, Stack (Login ↔ Tabs), PreferencesProvider
- `app/screens/` – alle Screens (SwipeScreen, FavoritesScreen, RecipeDetailScreen, CreateRecipeScreen, EditRecipeScreen, MyRecipesScreen, LoginScreen, ProfileScreen)
- `app/hooks/` – custom Hooks (useRecipes, useFavorites, useSwipe, useRating, useImageUpload, usePreferences, useHiddenRecipes, useIngredientSuggestions, useUtensilSuggestions)
- `app/lib/` – Supabase-Client (`supabase.ts`), `PreferencesContext.tsx`
- `app/types/` – gemeinsame TypeScript-Typen (`index.ts`)
- `assets/` – App-Icons und Splash-Screen
- Kein `components/`-Ordner bisher – UI-Logik liegt direkt in den Screens

## Code-Konventionen
- Funktionale Komponenten mit Hooks, keine Klassenkomponenten.
- Strikte Typisierung – kein `any`, lieber präzise Typen oder `unknown`.
- Komponenten und Dateien in PascalCase, Hooks mit `use`-Präfix.
- Async-Logik mit `async/await`, Fehler immer abfangen.
- Wiederverwendbare Styles zentral halten, keine verstreuten Inline-Styles.

## Supabase-Regeln
- Der Supabase-Client wird zentral erstellt (z.B. `lib/supabase.ts`) und überall importiert – nicht mehrfach instanziieren.
- **Niemals** Keys oder Secrets im Code hardcoden. Immer über `process.env.EXPO_PUBLIC_...` aus der `.env`.
- Nur der Anon-Key gehört in die App. Der Service-Role-Key darf NIE in den Client-Code.
- Datenbankzugriffe gehen davon aus, dass Row Level Security (RLS) aktiv ist.
- Für getippte Queries die generierten Supabase-Typen verwenden (`supabase gen types typescript`).

## Was Claude NICHT tun soll
- Keine Secrets, API-Keys oder `.env`-Inhalte ausgeben oder committen.
- Keine generierten Dateien manuell bearbeiten (Supabase-Typen, `ios/` und `android/` aus Prebuild).
- Keine neuen Dependencies hinzufügen, ohne es vorher kurz zu begründen.
- Bei größeren Änderungen erst den Plan nennen, dann umsetzen.

## Hinweise
- Die App hat keinen `components/`-Ordner. Wiederverwendbare UI-Teile ggf. dort anlegen, wenn mehrere Screens etwas teilen.
- `.env`, `.env.local`, `.env.production` sind in `.gitignore` – Supabase-Keys sind geschützt.
