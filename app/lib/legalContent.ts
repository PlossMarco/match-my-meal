/**
 * Inhalt für den LegalScreen (Datenschutz & Impressum).
 *
 * Als strukturierte Daten statt Markdown, damit kein Markdown-Renderer als
 * zusätzliche Dependency nötig ist.
 *
 * WICHTIG: Muss inhaltlich synchron zu PRIVACY_POLICY.md im Projektwurzel-
 * verzeichnis bleiben. Diese Datei ist die Fassung, die Nutzer in der App
 * sehen; die Markdown-Datei ist die Fassung, die für das Play-Store-Listing
 * gehostet wird. Änderungen immer in beiden nachziehen.
 */

export const LEGAL_LAST_UPDATED = 'Juli 2026';

export type LegalBlock =
  | { type: 'section'; title: string }
  | { type: 'text'; text: string }
  | { type: 'bullets'; items: string[] }
  | { type: 'pairs'; caption?: string; pairs: [string, string][] };

export const privacyPolicy: LegalBlock[] = [
  {
    type: 'section',
    title: '1. Welche Daten wir erheben',
  },
  {
    type: 'pairs',
    caption: 'Wenn du Match My Meal nutzt, erheben und verarbeiten wir folgende Daten:',
    pairs: [
      ['E-Mail-Adresse', 'Konto-Erstellung und Login'],
      ['Benutzername', 'Anzeige in der App'],
      ['Rezepte (Titel, Zutaten, Schritte, Bilder)', 'Kernfunktion der App'],
      ['Favoriten & Bewertungen', 'Personalisierung'],
      ['Kommentare & Notizen', 'Kernfunktion der App'],
      ['Gruppen-Mitgliedschaften', 'Gruppen-Feature'],
      ['Swiping-Verhalten (Likes/Dislikes)', 'Rezeptvorschläge verbessern'],
      ['Abo-Status', 'Freemium-Zugang verwalten'],
      ['Geräteinformationen (OS, App-Version)', 'Technischer Betrieb'],
      ['Aktivitätsdaten (Schritte, Aktivkalorien)', 'Rezeptvorschläge passend zum Tagesverbrauch – nur optional, siehe Abschnitt 4'],
    ],
  },
  {
    type: 'text',
    text: 'Wir erheben keine Standortdaten, keine Kontakte und keine Gerätekennungen für Werbung.',
  },

  { type: 'section', title: '2. Rechtsgrundlage' },
  { type: 'text', text: 'Die Verarbeitung erfolgt auf Basis von:' },
  {
    type: 'bullets',
    items: [
      'Art. 6 Abs. 1 lit. b DSGVO – Vertragserfüllung (Bereitstellung der App-Funktionen)',
      'Art. 6 Abs. 1 lit. f DSGVO – Berechtigtes Interesse (technischer Betrieb, Sicherheit)',
    ],
  },

  { type: 'section', title: '3. Auftragsverarbeiter' },
  { type: 'text', text: 'Wir nutzen folgende Dienstleister, die Daten in unserem Auftrag verarbeiten:' },
  {
    type: 'pairs',
    pairs: [
      ['Supabase Inc.', 'Datenbankhosting, Authentifizierung und Datenspeicherung. Server-Standort: EU (Frankfurt, AWS eu-central-1). supabase.com/privacy'],
      ['RevenueCat Inc.', 'Verwaltung von In-App-Abonnements. Verarbeitet nur Kauf- und Abo-Informationen, keine App-Inhalte. revenuecat.com/privacy'],
      ['Apple App Store / Google Play', 'Zahlungsabwicklung für Abonnements gemäß deren eigenen Datenschutzbestimmungen.'],
    ],
  },

  { type: 'section', title: '4. Gesundheitsdaten (Health Connect & Apple Health)' },
  {
    type: 'text',
    text: 'Match My Meal kann – nur wenn du es aktiv erlaubst – zwei Werte aus Health Connect (Android) bzw. Apple Health (iOS) lesen: deine Schritte und deine Aktivkalorien des laufenden Tages.',
  },
  {
    type: 'text',
    text: 'Wofür: Daraus wird ausschließlich auf dem Gerät ein grobes Aktivitätsniveau (niedrig / mittel / hoch) abgeleitet, um dir passende Rezepte vorzuschlagen – etwa proteinreichere Gerichte nach einem aktiven Tag.',
  },
  {
    type: 'bullets',
    items: [
      'Der Zugriff erfolgt ausschließlich lesend. Wir schreiben keinerlei Daten zurück.',
      'Die Werte werden nicht an unsere Server oder an Dritte übertragen. Sie verlassen dein Gerät nicht.',
      'Es findet keine dauerhafte Speicherung statt: Die Werte werden gelesen, im Arbeitsspeicher ausgewertet und beim Beenden der App verworfen.',
      'Gesundheitsdaten werden nicht für Werbung, Profilbildung oder Weitergabe genutzt.',
    ],
  },
  {
    type: 'text',
    text: 'Rechtsgrundlage: Art. 9 Abs. 2 lit. a DSGVO – deine ausdrückliche Einwilligung. Diese ist freiwillig; die App ist ohne sie in vollem Umfang nutzbar.',
  },
  {
    type: 'text',
    text: 'Widerruf: jederzeit in der App unter Profil → Gesundheitsdaten, oder systemweit in den Health-Connect- bzw. Apple-Health-Einstellungen deines Geräts. Da nichts gespeichert wird, sind mit dem Widerruf sofort alle Aktivitätsdaten aus der App verschwunden.',
  },

  { type: 'section', title: '5. Speicherdauer' },
  {
    type: 'text',
    text: 'Deine Daten werden gespeichert, solange dein Konto aktiv ist. Nach Account-Löschung werden alle personenbezogenen Daten innerhalb von 30 Tagen dauerhaft gelöscht.',
  },
  {
    type: 'text',
    text: 'Für Abonnements gelten die gesetzlichen Aufbewahrungsfristen (10 Jahre für Buchungsdaten).',
  },

  { type: 'section', title: '6. Deine Rechte' },
  {
    type: 'bullets',
    items: [
      'Auskunft – Welche Daten wir über dich gespeichert haben',
      'Berichtigung – Falsche Daten korrigieren (unter „Account verwalten")',
      'Löschung – Account und alle Daten löschen (Profil → Account verwalten → Account dauerhaft löschen)',
      'Datenübertragbarkeit – Deine Daten in einem gängigen Format erhalten',
      'Widerspruch – Verarbeitung auf Basis berechtigten Interesses widersprechen',
    ],
  },
  {
    type: 'text',
    text: 'Zur Ausübung deiner Rechte wende dich an support@matchmymeal.app. Du hast außerdem das Recht, dich bei einer Datenschutzaufsichtsbehörde zu beschweren – in Deutschland beim jeweiligen Landesbeauftragten für Datenschutz.',
  },

  { type: 'section', title: '7. Account löschen' },
  {
    type: 'text',
    text: 'Du kannst deinen Account und alle dazugehörigen Daten jederzeit direkt in der App löschen: Profil → Account verwalten → Account dauerhaft löschen. Alternativ per E-Mail an support@matchmymeal.app.',
  },

  { type: 'section', title: '8. Datensicherheit' },
  {
    type: 'text',
    text: 'Alle Daten werden verschlüsselt übertragen (HTTPS/TLS). Die Datenbank ist durch Row Level Security (RLS) geschützt – du kannst nur auf deine eigenen Daten zugreifen.',
  },

  { type: 'section', title: '9. Minderjährige' },
  {
    type: 'text',
    text: 'Match My Meal richtet sich nicht an Kinder unter 16 Jahren. Wir erheben wissentlich keine Daten von Personen unter 16 Jahren.',
  },

  { type: 'section', title: '10. Änderungen dieser Datenschutzerklärung' },
  {
    type: 'text',
    text: 'Bei wesentlichen Änderungen informieren wir dich per E-Mail oder In-App-Hinweis. Das Datum der letzten Änderung steht immer oben auf dieser Seite.',
  },
];

export const imprint: LegalBlock[] = [
  { type: 'section', title: 'Angaben gemäß § 5 TMG' },
  {
    type: 'text',
    text: 'Marco Ploss\nDeutschland',
  },
  {
    type: 'text',
    text: 'Kontakt: support@matchmymeal.app',
  },
  { type: 'section', title: 'Verantwortlich für den Inhalt' },
  {
    type: 'text',
    text: 'Marco Ploss, Anschrift wie oben.',
  },
];
