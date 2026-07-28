import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Image, TextInput, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigation } from '@react-navigation/native';
import { useRating } from '../hooks/useRating';
import { useComments } from '../hooks/useComments';
import { useTheme } from '../lib/SettingsContext';
import { fonts } from '../lib/theme';
import { usePurchases } from '../hooks/usePurchases';
import { addRecipeIngredientsToList } from '../hooks/useShoppingList';

const formatAmount = (amount: number, scale: number): string => {
  const scaled = Math.round(amount * scale * 100) / 100;
  if (scaled % 1 === 0) return String(scaled);
  return scaled.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
};

export const RecipeDetailScreen = ({ route }: any) => {
  const { recipeId } = route.params;
  const [recipe, setRecipe] = useState<any>(null);
  const [ingredients, setIngredients] = useState<any[]>([]);
  const [utensils, setUtensils] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOwnRecipe, setIsOwnRecipe] = useState(false);
  const [creatorUsername, setCreatorUsername] = useState<string | null>(null);
  const [servings, setServings] = useState(1);

  const navigation = useNavigation();
  const theme = useTheme();
  const { userRating, averageRating, ratingCount, submitRating, deleteRating } = useRating(recipeId);
  const { comments, currentUserId, submit: submitComment, remove: removeComment, report: reportComment } = useComments(recipeId);
  const [commentText, setCommentText] = useState('');
  const [note, setNote] = useState('');
  const [noteSaved, setNoteSaved] = useState(false);
  const [alternatives, setAlternatives] = useState<Record<string, any[]>>({});
  const [showVeganMode, setShowVeganMode] = useState(false);
  const [imageLoading, setImageLoading] = useState(true);
  const [addedToList, setAddedToList] = useState(false);
  const { isPro } = usePurchases();

  useEffect(() => {
    const loadRecipeDetails = async () => {
      try {
        const { data: recipeData } = await supabase
          .from('recipes').select('*').eq('id', recipeId).single();
        const { data: ingredientsData } = await supabase
          .from('ingredients').select('*').eq('recipe_id', recipeId).order('sort_order');
        const { data: utensilsData } = await supabase
          .from('utensils').select('*').eq('recipe_id', recipeId).order('sort_order');

        setRecipe(recipeData);
        setServings(recipeData?.servings ?? 1);
        setIngredients(ingredientsData || []);
        setUtensils(utensilsData || []);
        setImageLoading(true);

        // Vegane Alternativen global via ingredient_suggestions + Creator-Ausschlüsse laden
        if (recipeData?.can_be_vegan && !recipeData?.vegan) {
          const nonVeganIngredients = (ingredientsData || []).filter((i: any) => !i.is_vegan);
          if (nonVeganIngredients.length > 0) {
            const names = nonVeganIngredients.map((i: any) => i.name);
            const [{ data: suggestions }, { data: exclusions }] = await Promise.all([
              supabase
                .from('ingredient_suggestions')
                .select('name, vegan_alternative_id, adaptation_quality, alternative_note')
                .in('name', names)
                .not('vegan_alternative_id', 'is', null),
              supabase
                .from('recipe_alternative_exclusions')
                .select('ingredient_name, alternative_suggestion_id')
                .eq('recipe_id', recipeId),
            ]);
            if (suggestions && suggestions.length > 0) {
              const altIds = [...new Set(suggestions.map((s: any) => s.vegan_alternative_id as string))];
              const { data: altSuggs } = await supabase
                .from('ingredient_suggestions')
                .select('id, name, unit_suggestion')
                .in('id', altIds);
              const altMap: Record<string, any> = {};
              (altSuggs || []).forEach((a: any) => { altMap[a.id] = a; });
              const excludedSet = new Set(
                (exclusions || []).map((e: any) => `${e.ingredient_name}::${e.alternative_suggestion_id}`)
              );
              const map: Record<string, any[]> = {};
              for (const s of suggestions) {
                const alt = altMap[s.vegan_alternative_id];
                if (!alt) continue;
                const ing = nonVeganIngredients.find((i: any) => i.name === s.name);
                if (!ing) continue;
                if (!map[ing.id]) map[ing.id] = [];
                map[ing.id].push({
                  id: s.vegan_alternative_id,
                  name: alt.name,
                  unit: alt.unit_suggestion,
                  adaptation_quality: s.adaptation_quality ?? 'good',
                  note: s.alternative_note,
                  excluded: excludedSet.has(`${s.name}::${s.vegan_alternative_id}`),
                });
              }
              setAlternatives(map);
            }
          }
        }

        const { data: { user } } = await supabase.auth.getUser();
        if (user && recipeData?.created_by === user.id) setIsOwnRecipe(true);

        if (user) {
          const { data: prefData } = await supabase
            .from('user_recipe_preferences')
            .select('note')
            .eq('user_id', user.id)
            .eq('recipe_id', recipeId)
            .maybeSingle();
          if (prefData?.note) setNote(prefData.note);
        }

        if (recipeData?.created_by) {
          const { data: profileData } = await supabase
            .from('profiles')
            .select('username')
            .eq('id', recipeData.created_by)
            .single();
          if (profileData?.username) setCreatorUsername(profileData.username);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    loadRecipeDetails();
  }, [recipeId]);

  const addToShoppingList = async () => {
    const scale = servings / (recipe.servings || 1);
    const scaledIngredients = ingredients.map((ing: any) => ({
      name: ing.name,
      amount: ing.amount != null ? Math.round(ing.amount * scale * 100) / 100 : null,
      unit: ing.unit ?? null,
    }));
    try {
      const result = await addRecipeIngredientsToList(recipeId, scaledIngredients);
      setAddedToList(true);
      setTimeout(() => setAddedToList(false), 2000);
      if (result.skipped > 0) {
        Alert.alert(
          'Zur Einkaufsliste hinzugefügt',
          `${result.added} Zutat${result.added === 1 ? '' : 'en'} hinzugefügt, ${result.skipped} hattest du schon ausreichend im Lager.`
        );
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Fehler', 'Zutaten konnten nicht zur Einkaufsliste hinzugefügt werden.');
    }
  };

  const saveNote = async () => {
    if (!currentUserId) return;
    await supabase
      .from('user_recipe_preferences')
      .upsert({ user_id: currentUserId, recipe_id: recipeId, note: note.trim() || null },
               { onConflict: 'user_id,recipe_id' });
    setNoteSaved(true);
    setTimeout(() => setNoteSaved(false), 2000);
  };

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.text} />
      </View>
    );
  }

  if (!recipe) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <Text style={{ color: theme.text }}>Rezept nicht gefunden</Text>
      </View>
    );
  }

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.bg }]}>
      <View>
        {recipe.image_url ? (
          <>
            {imageLoading && (
              <View style={[styles.imagePlaceholder, { backgroundColor: theme.card }]}>
                <ActivityIndicator size="large" color={theme.text} />
              </View>
            )}
            <Image
              source={{ uri: recipe.image_url }}
              style={[styles.recipeImage, imageLoading && { display: 'none' }]}
              onLoadStart={() => setImageLoading(true)}
              onLoadEnd={() => setImageLoading(false)}
              onError={() => setImageLoading(false)}
            />
          </>
        ) : (
          <View style={[styles.imagePlaceholder, { backgroundColor: theme.card }]}>
            <Text style={styles.emoji}>🍽️</Text>
          </View>
        )}
        <TouchableOpacity style={[styles.backButton, { backgroundColor: theme.card }]} onPress={() => navigation.goBack()}>
          <Text style={[styles.backButtonText, { color: theme.text }]}>←</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <Text style={[styles.title, { color: theme.text }]}>{recipe.title}</Text>
        {creatorUsername && (
          <Text style={[styles.creator, { color: theme.subtext }]}>von {creatorUsername}</Text>
        )}
        <Text style={[styles.prepTime, { color: theme.subtext }]}>⏱ {recipe.prep_time} Minuten</Text>

        <View style={styles.servingsRow}>
          <Text style={[styles.servingsLabel, { color: theme.subtext }]}>Portionen</Text>
          <TouchableOpacity
            style={[styles.servingsBtn, { backgroundColor: theme.card }]}
            onPress={() => setServings(s => Math.max(1, s - 1))}
          >
            <Text style={[styles.servingsBtnText, { color: theme.text }]}>−</Text>
          </TouchableOpacity>
          <Text style={[styles.servingsCount, { color: theme.text }]}>{servings}</Text>
          <TouchableOpacity
            style={[styles.servingsBtn, { backgroundColor: theme.card }]}
            onPress={() => setServings(s => s + 1)}
          >
            <Text style={[styles.servingsBtnText, { color: theme.text }]}>+</Text>
          </TouchableOpacity>
        </View>

        {/* Warnhinweise */}
        {(recipe.high_sat_fat || recipe.high_sugar || recipe.high_sodium || recipe.ultra_processed || recipe.high_calorie) && (
          <View style={styles.warningsRow}>
            {recipe.high_sat_fat    && <View style={styles.warningBadge}><Text style={styles.warningText}>Viel ges. Fette</Text></View>}
            {recipe.high_sugar      && <View style={styles.warningBadge}><Text style={styles.warningText}>Viel Zucker</Text></View>}
            {recipe.high_sodium     && <View style={styles.warningBadge}><Text style={styles.warningText}>Viel Salz</Text></View>}
            {recipe.ultra_processed && <View style={styles.warningBadge}><Text style={styles.warningText}>Stark verarbeitet</Text></View>}
            {recipe.high_calorie    && <View style={styles.warningBadge}><Text style={styles.warningText}>Kalorienreich</Text></View>}
          </View>
        )}

        {/* Bewertungs-Bereich */}
        <View style={[styles.ratingBox, { backgroundColor: theme.card }]}>
          {ratingCount > 0 ? (
            <Text style={[styles.averageText, { color: theme.text }]}>
              ★ {averageRating.toFixed(1)}{' '}
              <Text style={[styles.ratingCountText, { color: theme.subtext }]}>({ratingCount} {ratingCount === 1 ? 'Bewertung' : 'Bewertungen'})</Text>
            </Text>
          ) : (
            <Text style={[styles.ratingCountText, { color: theme.subtext }]}>Noch keine Bewertungen</Text>
          )}

          {isOwnRecipe ? (
            <Text style={[styles.ownRecipeHint, { color: theme.subtext }]}>Dein eigenes Rezept kannst du nicht bewerten</Text>
          ) : (
            <>
              <Text style={[styles.yourRatingLabel, { color: theme.subtext }]}>Deine Bewertung</Text>
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map(n => (
                  <TouchableOpacity key={n} onPress={() => submitRating(n)} activeOpacity={0.7}>
                    <Text style={styles.star}>{n <= (userRating || 0) ? '★' : '☆'}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {userRating && (
                <TouchableOpacity onPress={deleteRating}>
                  <Text style={[styles.removeRating, { color: theme.subtext }]}>Bewertung entfernen</Text>
                </TouchableOpacity>
              )}
            </>
          )}
        </View>

        {recipe.description && (
          <Text style={[styles.description, { color: theme.subtext }]}>{recipe.description}</Text>
        )}

        {ingredients.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Zutaten</Text>
            {ingredients.map((ingredient: any) => (
              <View style={styles.listItem} key={ingredient.id}>
                <Text style={[styles.bullet, { color: theme.subtext }]}>•</Text>
                <Text style={[styles.listText, { color: theme.text }]}>
                  {ingredient.amount != null && `${formatAmount(ingredient.amount, servings / (recipe.servings || 1))} `}
                  {ingredient.unit && `${ingredient.unit} `}
                  {ingredient.name}
                </Text>
              </View>
            ))}
            <TouchableOpacity style={styles.shoppingListButton} onPress={addToShoppingList}>
              <Text style={styles.shoppingListButtonText}>
                {addedToList ? '✓ Zur Einkaufsliste hinzugefügt' : '🛒 Zutaten zur Einkaufsliste hinzufügen'}
              </Text>
            </TouchableOpacity>
          </>
        )}

        {/* Vegan-Toggle + Alternativen */}
        {recipe.can_be_vegan && !recipe.vegan && Object.keys(alternatives).length > 0 && (
          <>
            <TouchableOpacity
              style={[styles.veganToggle, showVeganMode && styles.veganToggleActive]}
              onPress={() => {
                if (!isPro) {
                  (navigation as any).navigate('Paywall');
                  return;
                }
                setShowVeganMode(v => !v);
              }}
            >
              <Text style={[styles.veganToggleLabel, { color: showVeganMode ? '#fff' : '#4A6B1E' }]}>
                🌱 Vegan zubereiten
              </Text>
              <Text style={[styles.veganTogglePill, {
                backgroundColor: showVeganMode ? 'rgba(255,255,255,0.2)' : '#c5e1a5',
                color: showVeganMode ? '#fff' : '#4A6B1E',
              }]}>
                {showVeganMode ? 'AN' : 'AUS'}
              </Text>
            </TouchableOpacity>

            {showVeganMode && (
              <View style={styles.veganBox}>
                <Text style={[styles.veganBoxSub, { color: theme.subtext }]}>
                  Tausche diese Zutaten aus:
                </Text>
                {ingredients
                  .filter((i: any) => alternatives[i.id])
                  .map((ing: any) => (
                    <View key={ing.id} style={styles.veganSwap}>
                      <View style={styles.veganRow}>
                        <Text style={styles.veganCross}>✕</Text>
                        <Text style={styles.veganOriginalText}>
                          {ing.amount != null
                            ? `${formatAmount(ing.amount, servings / (recipe.servings || 1))} `
                            : ''}
                          {ing.unit ? `${ing.unit} ` : ''}
                          {ing.name}
                        </Text>
                      </View>
                      {alternatives[ing.id].map((alt: any) => (
                        <View
                          key={alt.id}
                          style={[styles.veganAltItemRow, alt.excluded ? styles.veganAltExcluded : styles.veganAltIncluded]}
                        >
                          <Text style={[styles.veganCheck, { color: alt.excluded ? '#e24b4a' : '#4A6B1E' }]}>
                            {alt.excluded ? '✕' : '✓'}
                          </Text>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.veganAltText, {
                              color: alt.excluded ? '#aaa' : theme.text,
                              textDecorationLine: alt.excluded ? 'line-through' : 'none',
                            }]}>
                              {alt.unit ? `${alt.unit} ` : ''}
                              {alt.name}
                              {!alt.excluded && alt.adaptation_quality !== 'perfect' && (
                                <Text style={[styles.veganQuality, { color: theme.subtext }]}>
                                  {'  ·  '}
                                  {alt.adaptation_quality === 'good'
                                    ? 'minimaler Unterschied'
                                    : 'merklicher Unterschied'}
                                </Text>
                              )}
                            </Text>
                            {alt.excluded && (
                              <Text style={styles.veganExcludedNote}>Vom Ersteller nicht empfohlen</Text>
                            )}
                            {!alt.excluded && alt.note ? (
                              <Text style={[styles.veganNote, { color: theme.subtext }]}>{alt.note}</Text>
                            ) : null}
                          </View>
                        </View>
                      ))}
                    </View>
                  ))}
              </View>
            )}
          </>
        )}

        {utensils.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Utensilien</Text>
            {utensils.map((utensil: any) => (
              <View style={styles.listItem} key={utensil.id}>
                <Text style={[styles.bullet, { color: theme.subtext }]}>•</Text>
                <Text style={[styles.listText, { color: theme.text }]}>{utensil.name}</Text>
              </View>
            ))}
          </>
        )}

        <TouchableOpacity
          style={[styles.cookButton, { backgroundColor: theme.accent }]}
          onPress={() => (navigation as any).navigate('Cooking', { recipeId, recipeTitle: recipe.title })}
        >
          <Text style={[styles.cookButtonText, { color: theme.bg }]}>Jetzt nachkochen</Text>
        </TouchableOpacity>

        {/* Meine Notiz */}
        {currentUserId && (
          <>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Meine Notiz</Text>
            <View style={[styles.noteBox, { backgroundColor: theme.card }]}>
              <TextInput
                style={[styles.noteInput, { color: theme.text }]}
                placeholder="Persönliche Notiz zum Rezept…"
                placeholderTextColor={theme.subtext}
                value={note}
                onChangeText={text => { setNote(text); setNoteSaved(false); }}
                multiline
                maxLength={1000}
              />
              <TouchableOpacity
                style={[styles.noteSaveBtn, { backgroundColor: theme.accent }]}
                onPress={saveNote}
              >
                <Text style={[styles.noteSaveBtnText, { color: theme.bg }]}>
                  {noteSaved ? 'Gespeichert ✓' : 'Speichern'}
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}

        {/* Kommentare */}
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Kommentare{comments.length > 0 ? ` (${comments.length})` : ''}
        </Text>

        {comments.map(c => (
          <View key={c.id} style={[styles.commentCard, { backgroundColor: theme.card }]}>
            <View style={styles.commentHeader}>
              <Text style={[styles.commentAuthor, { color: theme.text }]}>
                {c.username}
              </Text>
              <Text style={[styles.commentDate, { color: theme.subtext }]}>
                {new Date(c.created_at).toLocaleDateString('de-DE')}
              </Text>
            </View>
            <Text style={[styles.commentBody, { color: theme.text }]}>{c.body}</Text>
            {c.user_id === currentUserId ? (
              <TouchableOpacity onPress={() => Alert.alert(
                'Kommentar löschen',
                'Möchtest du diesen Kommentar wirklich löschen?',
                [
                  { text: 'Abbrechen', style: 'cancel' },
                  { text: 'Löschen', style: 'destructive', onPress: () => removeComment(c.id) },
                ],
              )}>
                <Text style={[styles.commentAction, { color: theme.subtext }]}>Löschen</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={async () => {
                const result = await reportComment(c.id);
                if (result === 'ok') Alert.alert('Gemeldet', 'Der Kommentar wurde gemeldet. Danke.');
                else if (result === 'already') Alert.alert('Bereits gemeldet', 'Du hast diesen Kommentar bereits gemeldet.');
                else Alert.alert('Fehler', 'Meldung konnte nicht gespeichert werden.');
              }}>
                <Text style={[styles.commentAction, { color: theme.subtext }]}>Melden</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}

        {currentUserId ? (
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={[styles.commentInputRow, { backgroundColor: theme.card }]}>
              <TextInput
                style={[styles.commentInput, { color: theme.text }]}
                placeholder="Kommentar schreiben…"
                placeholderTextColor={theme.subtext}
                value={commentText}
                onChangeText={setCommentText}
                multiline
                maxLength={500}
              />
              <TouchableOpacity
                style={[styles.commentSendBtn, { backgroundColor: theme.accent }]}
                onPress={async () => {
                  const ok = await submitComment(commentText);
                  if (ok) setCommentText('');
                }}
                disabled={!commentText.trim()}
              >
                <Text style={[styles.commentSendText, { color: theme.bg }]}>Senden</Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        ) : (
          <Text style={[styles.commentLoginHint, { color: theme.subtext }]}>
            Melde dich an, um zu kommentieren.
          </Text>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  recipeImage: { height: 250, width: '100%' },
  imagePlaceholder: { height: 250, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 80 },
  backButton: {
    position: 'absolute', top: 50, left: 16,
    borderRadius: 20, width: 40, height: 40,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 8, elevation: 3, zIndex: 10,
  },
  backButtonText: { fontSize: 20 },
  content: { padding: 20 },
  title: { fontFamily: fonts.display, fontSize: 26, marginBottom: 8 },
  creator: { fontFamily: fonts.body, fontSize: 14, marginBottom: 4 },
  prepTime: { fontFamily: fonts.body, fontSize: 16, marginBottom: 12 },
  warningsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 16 },
  warningBadge: {
    backgroundColor: '#fff3e0', paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 20, borderWidth: 1, borderColor: '#ffcc80',
  },
  warningText: { fontFamily: fonts.body, fontSize: 12, color: '#e65100' },
  ratingBox: { borderRadius: 12, padding: 16, marginBottom: 24 },
  averageText: { fontFamily: fonts.display, fontSize: 18 },
  ratingCountText: { fontFamily: fonts.body, fontSize: 14 },
  yourRatingLabel: { fontFamily: fonts.body, fontSize: 14, marginTop: 14, marginBottom: 6 },
  starsRow: { flexDirection: 'row', gap: 4 },
  star: { fontSize: 32, color: '#f5a623' },
  removeRating: { fontFamily: fonts.body, fontSize: 13, textDecorationLine: 'underline', marginTop: 10 },
  ownRecipeHint: { fontFamily: fonts.body, fontSize: 14, marginTop: 12, fontStyle: 'italic' },
  description: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, marginBottom: 24 },
  sectionTitle: { fontFamily: fonts.display, fontSize: 18, marginBottom: 12, marginTop: 8 },
  listItem: { flexDirection: 'row', marginBottom: 8, alignItems: 'flex-start' },
  bullet: { fontSize: 16, marginRight: 8, marginTop: 2 },
  listText: { fontFamily: fonts.body, fontSize: 15, flex: 1 },
  shoppingListButton: {
    borderWidth: 1, borderColor: '#c5e1a5', backgroundColor: '#f1f8e9',
    borderRadius: 10, padding: 12, alignItems: 'center', marginTop: 12,
  },
  shoppingListButtonText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: '#4A6B1E' },
  cookButton: { borderRadius: 14, padding: 16, alignItems: 'center', marginTop: 32, marginBottom: 8 },
  cookButtonText: { fontFamily: fonts.label, fontSize: 17 },
  servingsRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  servingsLabel: { fontFamily: fonts.body, fontSize: 15, flex: 1 },
  servingsBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  servingsBtnText: { fontSize: 20, lineHeight: 24 },
  servingsCount: { fontFamily: fonts.bodyMedium, fontSize: 18, minWidth: 28, textAlign: 'center' },
  commentCard: { borderRadius: 10, padding: 12, marginBottom: 10 },
  commentHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  commentAuthor: { fontFamily: fonts.label, fontSize: 14 },
  commentDate: { fontFamily: fonts.body, fontSize: 12 },
  commentBody: { fontFamily: fonts.body, fontSize: 15, lineHeight: 20 },
  commentAction: { fontFamily: fonts.body, fontSize: 12, marginTop: 6, textDecorationLine: 'underline' },
  commentInputRow: { flexDirection: 'row', borderRadius: 10, padding: 10, marginTop: 8, gap: 8, alignItems: 'flex-end' },
  commentInput: { fontFamily: fonts.body, flex: 1, fontSize: 15, minHeight: 40, maxHeight: 100 },
  commentSendBtn: { borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10 },
  commentSendText: { fontFamily: fonts.label, fontSize: 14 },
  commentLoginHint: { fontFamily: fonts.body, fontSize: 14, fontStyle: 'italic', marginTop: 8, marginBottom: 16 },
  noteBox: { borderRadius: 10, padding: 12, marginBottom: 24 },
  noteInput: { fontFamily: fonts.body, fontSize: 15, minHeight: 80, textAlignVertical: 'top', lineHeight: 22 },
  noteSaveBtn: { alignSelf: 'flex-end', borderRadius: 8, paddingHorizontal: 16, paddingVertical: 8, marginTop: 8 },
  noteSaveBtnText: { fontFamily: fonts.label, fontSize: 14 },
  veganToggle: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderRadius: 12, padding: 14, marginBottom: 8, marginTop: 8,
    borderWidth: 1, borderColor: '#c5e1a5', backgroundColor: '#f1f8e9',
  },
  veganToggleActive: { backgroundColor: '#4A6B1E', borderColor: '#4A6B1E' },
  veganToggleLabel: { fontFamily: fonts.label, fontSize: 15 },
  veganTogglePill: { fontSize: 12, fontFamily: fonts.label, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  veganBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#c5e1a5',
    backgroundColor: '#f1f8e9',
    padding: 16,
    marginBottom: 24,
  },
  veganBoxSub: { fontSize: 13, marginBottom: 12 },
  veganSwap: {
    paddingTop: 10,
    marginTop: 4,
    borderTopWidth: 0.5,
    borderTopColor: '#c5e1a5',
  },
  veganRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 4 },
  veganCross: { fontSize: 12, color: '#e24b4a', marginRight: 8, marginTop: 3, width: 14 },
  veganCheck: { fontSize: 14, color: '#4A6B1E', marginRight: 8, marginTop: 1, width: 14 },
  veganOriginalText: { fontSize: 14, color: '#888', textDecorationLine: 'line-through', flex: 1 },
  veganAltText: { fontSize: 15, flex: 1 },
  veganQuality: { fontSize: 12 },
  veganNote: { fontSize: 12, fontStyle: 'italic', marginTop: 2 },
  veganAltItemRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 4, borderRadius: 8, padding: 6 },
  veganAltIncluded: { backgroundColor: 'rgba(165, 214, 167, 0.2)' },
  veganAltExcluded: { backgroundColor: 'rgba(226, 75, 74, 0.06)' },
  veganExcludedNote: { fontFamily: fonts.body, fontSize: 12, color: '#e24b4a', fontStyle: 'italic', marginTop: 2 },
});
