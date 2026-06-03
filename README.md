# 🍽️ Rezept App

Eine mobile Rezept-App mit Tinder-artigem Swipe-Mechanismus für Android (iOS in Planung).

## Idee

Statt endlos durch Rezeptlisten zu scrollen, swipet der User durch Rezeptkarten – nach rechts für "interessiert mich", nach links für "nicht heute". Die App lernt mit der Zeit was dem User gefällt und blendet ungewollte Rezepte automatisch aus.

---

## Tech Stack

| Bereich | Technologie |
|---|---|
| Framework | React Native mit Expo (SDK 54) |
| Sprache | TypeScript |
| Backend & Datenbank | Supabase (PostgreSQL) |
| Authentifizierung | Supabase Auth |
| Navigation | React Navigation |
| Swipe Mechanismus | react-native-deck-swiper |

---

## Voraussetzungen

- Node.js (LTS Version)
- Expo CLI (`npm install -g expo-cli`)
- Expo Go App auf dem Handy
- Supabase Account

---

## Setup

### 1. Repository klonen

```bash
git clone https://github.com/DEIN-USERNAME/rezept-app.git
cd rezept-app
```

### 2. Dependencies installieren

```bash
npm install
```

### 3. Supabase einrichten

1. Neues Projekt auf [supabase.com](https://supabase.com) erstellen
2. SQL aus `database/schema.sql` ausführen (noch zu erstellen)
3. Datei `app/lib/supabase.ts` anpassen:

```typescript
const supabaseUrl = 'DEINE_PROJECT_URL';
const supabaseKey = 'DEIN_PUBLISHABLE_KEY';
```

### 4. App starten

```bash
npx expo start
```

QR Code mit Expo Go scannen.

---

## Ordnerstruktur

rezept-app/
├── app/
│   ├── screens/
│   │   ├── SwipeScreen.tsx       # Haupt-Screen mit Swipe Mechanismus
│   │   ├── FavoritesScreen.tsx   # Gemochte Rezepte
│   │   ├── ProfileScreen.tsx     # Präferenzen und Einstellungen
│   │   └── LoginScreen.tsx       # Login und Registrierung
│   │
│   ├── hooks/
│   │   ├── useRecipes.ts         # Rezepte laden mit Filtern
│   │   ├── useSwipe.ts           # Swipe Logik
│   │   ├── useFavorites.ts       # Favoriten laden
│   │   ├── useHiddenRecipes.ts   # Ausgeblendete Rezepte
│   │   ├── usePreferences.ts     # Präferenzen Interface
│   │   └── usePreferences.ts     # Präferenzen Hook
│   │
│   ├── lib/
│   │   ├── supabase.ts           # Supabase Client
│   │   └── PreferencesContext.tsx # Globaler State für Präferenzen
│   │
│   └── types/
│       └── index.ts              # TypeScript Interfaces
│
└── App.tsx                       # Navigation und Auth Setup

---

## Datenbankstruktur

| Tabelle | Beschreibung |
|---|---|
| `recipes` | Alle Rezepte |
| `ingredients` | Zutaten pro Rezept |
| `ingredient_alternatives` | Vegane/alternative Zutaten |
| `swipes` | Swipe Historie pro User |
| `user_preferences` | Ernährungspräferenzen |
| `user_recipe_preferences` | Ausblenden und Dislike Zähler |

---

## Implementierte Features

- ✅ Login & Registrierung
- ✅ Tinder-artiger Swipe Mechanismus
- ✅ Favoriten Screen
- ✅ Präferenzen Filter (vegan, vegetarisch, glutenfrei etc.)
- ✅ Zubereitungszeit Filter
- ✅ Rezepte ausblenden nach 3x Dislike
- ✅ Ausgeblendete Rezepte wieder einblenden
- ✅ Globaler State mit React Context

## Geplante Features

### App Features
- 🔲 Zutaten und vegane Alternativen einpflegen
- 🔲 "Aber vegan" Logik – nicht-vegane Rezepte automatisch anpassen
- 🔲 Portionsgröße direkt am Rezept anpassen
- 🔲 Vollständige Rezeptansicht mit Kochschritten (aktueller Detail-Screen ist nur die Zusammenfassung)
- 🔲 Kommentarfunktion für Rezepte (inkl. Moderation/Melden)

### Favoriten
- 🔲 Karten antippbar zur Detailansicht machen

### Swipe-Stapel
- 🔲 Gewichteter Zufall: abgelehnte Rezepte erscheinen gestuft seltener (nach 3x Ablehnen die Ausblenden-Frage)
- 🔲 Toggle: bereits favorisierte Rezepte beim Swipen ausblenden
- 🔲 SwipeScreen bei Fokus neu laden (damit geänderte Bilder sofort erscheinen)

### Score & Ranking
- ✅ Rating-System: Sterne 1-5, eine Bewertung pro User (änderbar/löschbar), eigene Rezepte nicht bewertbar
- 🔲 Score-Berechnung aus Rating (60%) + Like% (40%) mit Konfidenzfaktor gegen Wenig-Stimmen-Verzerrung
- 🔲 Ranking-Screen mit Kategorien (vegan, vegetarisch, glutenfrei, … + Newcomer ≤ 3 Monate alt)

### Gruppen Feature
- 🔲 Temporäre Gruppen (Party, Urlaub) – frisch swipen oder aus Favoriten
- 🔲 Dauerhafte Gruppen – "Was essen wir heute?" Screen
- 🔲 Geteilte ausgeblendete Rezepte pro User (gilt global für alle Screens)
- 🔲 Toggle: gefiltert (ausgeblendete versteckt) oder alle Rezepte anzeigen
- 🔲 Algorithmus: von Gruppe gelikte Rezepte häufiger anzeigen
- 🔲 Rezept des Tages basierend auf Gruppenvorlieben
- 🔲 Reset durch Entfernen und Wiederhinzufügen

### Versionsverlauf
- 🔲 Versionsverlauf UI im Edit Screen (max. 2 Versionen gleichzeitig, schlechtere fliegt raus)

### Monetarisierung
- 🔲 Freemium Modell
- 🔲 App Store Einreichung (Google Play zuerst, Apple später)

---

## Hinweise

- In der Datenbank bedeutet `direction = 'left'` gemocht und `direction = 'right'` nicht gemocht – wegen einem Bug in react-native-deck-swiper sind die Richtungen vertauscht
- Präferenzen wie pescetarisch, low carb, keto etc. sind in der DB vorhanden aber noch nicht als aktive Filter implementiert
## Offene redaktionelle Aufgaben

### Zutaten Datenbank – von Partnerin zu prüfen und zu befüllen
Die `ingredient_suggestions` Tabelle hat folgende Flags die korrekt gesetzt werden müssen:

| Flag | Beschreibung |
|---|---|
| `is_vegan` | Zutat ist vegan |
| `is_gluten_free` | Zutat ist glutenfrei |
| `is_lactose_free` | Zutat ist laktosefrei |
| `is_pescetarian` | Zutat ist für Pescetarier geeignet |
| `is_halal` | Zutat ist halal |
| `is_kosher` | Zutat ist koscher |
| `is_diabetes_friendly` | Zutat ist diabetesgerecht |
| `is_histamine_free` | Zutat ist histaminarm |
| `is_fructose_free` | Zutat ist fruktosearm |
| `is_low_carb` | Zutat ist low carb |
| `is_keto` | Zutat ist keto geeignet |
| `vegan_check_required` | Zutat ist manchmal nicht vegan – Warnung anzeigen |
| `gluten_check_required` | Zutat enthält manchmal Gluten – Warnung anzeigen |
| `lactose_check_required` | Zutat enthält manchmal Laktose – Warnung anzeigen |

**Wichtig:** Diese Werte sind aktuell noch nicht korrekt gesetzt und müssen von der Partnerin geprüft und eingetragen werden bevor die automatische Rezept-Flag Berechnung aktiviert wird.
