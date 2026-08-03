import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { Recipe, RecipeVersion } from '../types';
import { Preferences } from './usePreferences';
import { VersionDisplay } from '../lib/SettingsContext';

// Efraimidis-Spirakis weighted shuffle:
// Jedes Item bekommt key = random^(1/weight). Höheres Gewicht → tendentiell höherer Key → erscheint früher.
const weightedShuffle = (items: Recipe[], getWeight: (r: Recipe) => number): Recipe[] =>
  items
    .map(item => ({ item, key: Math.random() ** (1 / Math.max(getWeight(item), 0.001)) }))
    .sort((a, b) => b.key - a.key)
    .map(({ item }) => item);

const mergeVersion = (base: Recipe, v: RecipeVersion): Recipe => ({
  ...base,
  title: v.title,
  description: v.description,
  prep_time: v.prep_time,
  servings: v.servings,
  vegan: v.vegan,
  can_be_vegan: v.can_be_vegan,
});

// 'initial'  erster Aufbau, mit Ladeanzeige
// 'refresh'  neuer Stapel im Hintergrund, holt auch zwischenzeitlich angelegte Rezepte
// 'more'     nächste Seite, wird angehängt statt zu ersetzen
// 'newer'    nur seit dem letzten Blick hinzugekommene Rezepte, ebenfalls angehängt
type LoadMode = 'initial' | 'refresh' | 'more' | 'newer';

export const useRecipes = (
  preferences?: Preferences,
  hiddenRecipeIds: string[] = [],
  versionDisplay: VersionDisplay = 'best',
  enableInfiniteScroll = false,
) => {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  // Zählt nur hoch, wenn der Stapel komplett ersetzt wurde. Der SwipeScreen
  // setzt daran seinen Kartenindex zurück – beim Anhängen darf er das nicht,
  // sonst landet der Nutzer beim Nachladen wieder auf der ersten Karte.
  const [generation, setGeneration] = useState(0);

  const PAGE_SIZE = 20;

  // Bewusst Refs statt State bzw. Dependencies: eine Änderung an diesen Werten
  // darf den Stapel NICHT neu aufbauen. Vorher hingen offset und die
  // Ausschlussliste an loadRecipes – jeder Like erzeugte damit eine neue
  // Funktionsidentität, der Effekt feuerte und ersetzte den kompletten,
  // frisch gemischten Stapel unter dem Finger des Nutzers.
  const offsetRef = useRef(0);
  const snapshotRef = useRef<string | null>(null);
  // Obergrenze dessen, was der Nutzer schon im Stapel hat. Wandert nur beim
  // Modus 'newer' nach oben – der Snapshot für die Seitenfolge bleibt fest,
  // sonst würde sich die Pagination unter den bereits geladenen Seiten
  // verschieben.
  const newestSeenRef = useRef<string | null>(null);
  const excludedRef = useRef<string[]>(hiddenRecipeIds);
  const loadedIdsRef = useRef<Set<string>>(new Set());
  const inFlightRef = useRef(false);
  // Laufende Nummer je Abfrage. Trifft eine Antwort ein, die nicht mehr die
  // aktuelle ist – etwa weil zwischenzeitlich ein Filter geändert wurde –
  // wird sie verworfen, statt den neueren Stand zu überschreiben.
  const requestIdRef = useRef(0);

  // Ausschlüsse aktuell halten, ohne davon abzuhängen. Sie greifen beim
  // nächsten Laden – ein gerade gelikedes Rezept muss nicht sofort aus dem
  // Stapel verschwinden, es ist ohnehin durchgeswiped.
  useEffect(() => {
    excludedRef.current = hiddenRecipeIds;
  });

  const load = useCallback(async (mode: LoadMode = 'initial') => {
    // Nur das Nachladen wird abgeblockt, solange etwas läuft. Ein Neuaufbau
    // muss durchkommen, sonst bliebe eine Filteränderung wirkungslos.
    if (mode === 'more' && inFlightRef.current) return;
    inFlightRef.current = true;
    const requestId = ++requestIdRef.current;

    try {
      if (mode === 'initial') setLoading(true);
      // Fehler eines vorherigen Versuchs verwerfen – sonst bleibt der
      // SwipeScreen bis zum App-Neustart auf der Fehlermeldung stehen.
      setError(null);

      if (mode === 'initial' || mode === 'refresh') {
        offsetRef.current = 0;
        loadedIdsRef.current = new Set();
        // Neuer Snapshot. Innerhalb eines Stapels bleibt er stehen, damit die
        // Seitenfolge stabil ist; bei jedem Refresh rückt er nach und nimmt
        // zwischenzeitlich angelegte Rezepte mit auf.
        snapshotRef.current = enableInfiniteScroll ? new Date().toISOString() : null;
        newestSeenRef.current = snapshotRef.current;
      }

      // 'newer' ohne bekannte Obergrenze ergibt keinen Sinn – dann ist ohnehin
      // noch kein Stapel da, den man ergänzen könnte.
      if (mode === 'newer' && !newestSeenRef.current) return;

      const { data: { user } } = await supabase.auth.getUser();

      // Basisabfrage – ohne feste Sortierung, da wir gewichtet shufflen
      let query = supabase
        .from('recipes')
        .select('*');

      // Eigene Rezepte ausblenden
      if (user) {
        query = query.or(`created_by.neq.${user.id},created_by.is.null`);
      }

      const excluded = excludedRef.current;
      if (excluded.length > 0) {
        // not() erwartet rohe PostgREST-Syntax, also (a,b,c) mit Klammern.
        // Ein Array wird zu "not.in.a,b" und PostgREST antwortet mit 400.
        query = query.not('id', 'in', `(${excluded.join(',')})`);
      }

      // Nur Rezepte vom Snapshot-Zeitpunkt oder älter (konsistente Reihenfolge).
      // Bei 'newer' genau umgekehrt: alles, was seit dem letzten Blick dazukam.
      if (mode === 'newer') {
        query = query.gt('created_at', newestSeenRef.current as string);
      } else if (snapshotRef.current) {
        query = query.lte('created_at', snapshotRef.current);
      }

      if (preferences) {
        if (preferences.vegan) query = query.eq('vegan', true);
        if (preferences.vegetarian) query = query.eq('vegetarian', true);
        if (preferences.pescetarian) query = query.eq('pescetarian', true);
        if (preferences.low_carb) query = query.eq('low_carb', true);
        if (preferences.keto) query = query.eq('keto', true);
        if (preferences.gluten_free) query = query.eq('gluten_free', true);
        if (preferences.lactose_free) query = query.eq('lactose_free', true);
        if (preferences.fructose_free) query = query.eq('fructose_free', true);
        if (preferences.histamine_free) query = query.eq('histamine_free', true);
        if (preferences.diabetes_friendly) query = query.eq('diabetes_friendly', true);
        if (preferences.halal) query = query.eq('halal', true);
        if (preferences.kosher) query = query.eq('kosher', true);
        if (preferences.max_prep_time) query = query.lte('prep_time', preferences.max_prep_time);
      }

      // Pagination: limit + offset für Infinite Scroll
      // id als zweites Sortierkriterium – die importierten Rezepte teilen sich
      // ihren created_at (eine Transaktion). Ohne eindeutige Sortierung kann
      // Seite 2 Zeilen von Seite 1 wiederholen.
      if (enableInfiniteScroll) {
        query = query
          .order('created_at', { ascending: false })
          .order('id', { ascending: true });
        // 'newer' holt die Neuzugänge am Stück, ohne in die Seitenzählung
        // des bestehenden Stapels einzugreifen.
        query = mode === 'newer'
          ? query.limit(PAGE_SIZE)
          : query.range(offsetRef.current, offsetRef.current + PAGE_SIZE - 1);
      }

      const { data, error } = await query;
      if (error) throw error;

      // Überholt? Dann gehört das Ergebnis zu einem alten Filterstand.
      if (requestId !== requestIdRef.current) return;

      const baseRecipes: Recipe[] = data || [];

      // Prüfe ob noch mehr Rezepte verfügbar sind. 'newer' sagt darüber nichts
      // aus – es greift am anderen Ende der Zeitachse zu.
      if (enableInfiniteScroll && mode !== 'newer') {
        setHasMore(baseRecipes.length === PAGE_SIZE);
      }

      // Versionen laden und Karten basierend auf versionDisplay zusammenstellen
      let cards: Recipe[] = baseRecipes;
      if (baseRecipes.length > 0) {
        const { data: versionsData } = await supabase
          .from('recipe_versions')
          .select('*')
          .in('recipe_id', baseRecipes.map(r => r.id));

        const versionsByRecipe = new Map<string, RecipeVersion[]>();
        (versionsData ?? []).forEach((v: RecipeVersion) => {
          const list = versionsByRecipe.get(v.recipe_id) ?? [];
          list.push(v);
          versionsByRecipe.set(v.recipe_id, list);
        });

        cards = [];
        for (const recipe of baseRecipes) {
          const versions = (versionsByRecipe.get(recipe.id) ?? [])
            .sort((a, b) => {
              if (b.score !== a.score) return b.score - a.score;
              return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
            });

          if (versions.length < 2) {
            cards.push(recipe);
          } else if (versionDisplay === 'all') {
            versions.forEach(v => cards.push(mergeVersion(recipe, v)));
          } else if (versionDisplay === 'random') {
            const picked = versions[Math.floor(Math.random() * versions.length)];
            cards.push(mergeVersion(recipe, picked));
          } else {
            // 'best': erste nach score+date Sortierung
            cards.push(mergeVersion(recipe, versions[0]));
          }
        }
      }

      // Dislike-Zähler laden um Gewichte zu berechnen
      // Nur Einträge für die aktuell gefetchten Rezepte – kein full-table-scan
      const dislikeMap: Record<string, number> = {};
      if (user && cards.length > 0) {
        const { data: prefs } = await supabase
          .from('user_recipe_preferences')
          .select('recipe_id, dislike_count')
          .eq('user_id', user.id)
          .in('recipe_id', cards.map(r => r.id));
        prefs?.forEach((p: any) => { dislikeMap[p.recipe_id] = p.dislike_count; });
      }

      // Gewicht: 1 / 2^dislike_count → 0 Dislikes = 1.0, 1 = 0.5, 2 = 0.25, …
      const weighted = weightedShuffle(cards, r => 1 / Math.pow(2, dislikeMap[r.id] ?? 0));

      // Zweite Prüfung: zwischen Rezept-, Versions- und Dislike-Abfrage kann
      // ebenfalls ein neuer Ladevorgang gestartet worden sein.
      if (requestId !== requestIdRef.current) return;

      if (mode === 'more' || mode === 'newer') {
        // Nur wirklich neue Karten anhängen. Bei gleichem created_at kann
        // dieselbe Zeile sonst zweimal im Stapel landen.
        const fresh = weighted.filter(r => !loadedIdsRef.current.has(r.id));
        fresh.forEach(r => loadedIdsRef.current.add(r.id));

        if (mode === 'more') {
          offsetRef.current += PAGE_SIZE;
        } else {
          // Obergrenze nachziehen, damit dieselben Neuzugänge beim nächsten
          // Mal nicht erneut geholt werden.
          for (const r of baseRecipes) {
            if (!newestSeenRef.current || r.created_at > newestSeenRef.current) {
              newestSeenRef.current = r.created_at;
            }
          }
        }

        if (fresh.length > 0) setRecipes(prev => [...prev, ...fresh]);
      } else {
        loadedIdsRef.current = new Set(weighted.map(r => r.id));
        offsetRef.current = enableInfiniteScroll ? PAGE_SIZE : 0;
        setRecipes(weighted);
        setGeneration(g => g + 1);
      }
    } catch (err) {
      if (requestId === requestIdRef.current) setError('Rezepte konnten nicht geladen werden');
      console.error(err);
    } finally {
      // Eine überholte Antwort darf den Stapel des neueren Laufs nicht
      // überschreiben – das regeln die Prüfungen oben.
      if (requestId === requestIdRef.current) {
        inFlightRef.current = false;
      }
      // Die Ladeanzeige dagegen IMMER wegräumen, egal in welchem Modus und
      // egal ob überholt. Sonst genügt ein überholter Erstaufruf, und der
      // Screen bleibt für immer im Spinner stehen.
      setLoading(false);
    }
  // Nur echte Filteränderungen bauen den Stapel neu auf.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    preferences?.vegan,
    preferences?.vegetarian,
    preferences?.pescetarian,
    preferences?.gluten_free,
    preferences?.lactose_free,
    preferences?.low_carb,
    preferences?.keto,
    preferences?.fructose_free,
    preferences?.histamine_free,
    preferences?.diabetes_friendly,
    preferences?.halal,
    preferences?.kosher,
    preferences?.max_prep_time,
    versionDisplay,
    enableInfiniteScroll,
  ]);

  useEffect(() => {
    load('initial');
  }, [load]);

  // reload(true) = im Hintergrund, ohne Ladeanzeige. Signatur bleibt wie bisher.
  const reload = useCallback(
    (silent = false) => load(silent ? 'refresh' : 'initial'),
    [load],
  );

  const loadMore = useCallback(async () => {
    if (!hasMore || inFlightRef.current) return;
    await load('more');
  }, [hasMore, load]);

  // Hängt zwischenzeitlich angelegte Rezepte hinten an, ohne den laufenden
  // Stapel und die Position des Nutzers anzutasten.
  const loadNewer = useCallback(() => load('newer'), [load]);

  return { recipes, loading, error, reload, loadMore, loadNewer, hasMore, generation };
};
