import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Image } from 'react-native';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigation } from '@react-navigation/native';
import { useIngredientSuggestions } from '../hooks/useIngredientSuggestions';
import { useUtensilSuggestions } from '../hooks/useUtensilSuggestions';
import { useImageUpload } from '../hooks/useImageUpload';
import { useTheme } from '../lib/SettingsContext';
import { usePurchases } from '../hooks/usePurchases';
import { validateRecipeContent } from '../lib/recipeValidation';

const EMPTY_INGREDIENT = {
  name: '', amount: '', unit: '', is_vegan: true,
  high_protein: false, high_fiber: false, anti_inflammatory: false,
  high_sat_fat: false, high_sugar: false, high_sodium: false,
  ultra_processed: false, high_calorie: false,
};
const EMPTY_UTENSIL = { name: '' };

export const CreateRecipeScreen = () => {
  const navigation = useNavigation();
  const theme = useTheme();
  const { isPro } = usePurchases();
  const { pickImage, uploadImage, uploading } = useImageUpload();
  const { suggestions, searchIngredients, clearSuggestions } = useIngredientSuggestions();
  const { suggestions: utensilSuggestions, searchUtensils, clearSuggestions: clearUtensilSuggestions } = useUtensilSuggestions();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [prepTime, setPrepTime] = useState('');
  const [servings, setServings] = useState('2');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [ingredients, setIngredients] = useState([{ ...EMPTY_INGREDIENT }]);
  const [utensils, setUtensils] = useState([{ ...EMPTY_UTENSIL }]);
  const [activeIngredientIndex, setActiveIngredientIndex] = useState<number | null>(null);
  const [activeUtensilIndex, setActiveUtensilIndex] = useState<number | null>(null);
  const [steps, setSteps] = useState<string[]>(['']);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [veganAlternatives, setVeganAlternatives] = useState<Record<string, any[]>>({});
  const [altExclusions, setAltExclusions] = useState<Set<string>>(new Set());

  const nonVeganNamesKey = ingredients
    .filter(i => !i.is_vegan && i.name.trim())
    .map(i => i.name.trim())
    .sort()
    .join(',');

  useEffect(() => {
    if (!nonVeganNamesKey) { setVeganAlternatives({}); return; }
    const names = nonVeganNamesKey.split(',');
    const fetchAlts = async () => {
      const { data: suggestions } = await supabase
        .from('ingredient_suggestions')
        .select('name, vegan_alternative_id, adaptation_quality, alternative_note')
        .in('name', names)
        .not('vegan_alternative_id', 'is', null);
      if (!suggestions || suggestions.length === 0) { setVeganAlternatives({}); return; }
      const altIds = [...new Set(suggestions.map((s: any) => s.vegan_alternative_id as string))];
      const { data: altSuggs } = await supabase
        .from('ingredient_suggestions').select('id, name, unit_suggestion').in('id', altIds);
      const altMap: Record<string, any> = {};
      (altSuggs || []).forEach((a: any) => { altMap[a.id] = a; });
      const result: Record<string, any[]> = {};
      for (const s of suggestions) {
        const alt = altMap[s.vegan_alternative_id];
        if (!alt) continue;
        if (!result[s.name]) result[s.name] = [];
        result[s.name].push({
          id: s.vegan_alternative_id, name: alt.name, unit: alt.unit_suggestion,
          adaptation_quality: s.adaptation_quality ?? 'good', note: s.alternative_note,
        });
      }
      setVeganAlternatives(result);
    };
    fetchAlts();
  }, [nonVeganNamesKey]);

  const handleIngredientNameChange = (index: number, value: string) => {
    const updated = [...ingredients];
    updated[index] = { ...updated[index], name: value };
    setIngredients(updated);
    setActiveIngredientIndex(index);
    searchIngredients(value);
  };

  const selectSuggestion = (index: number, suggestion: any) => {
    const updated = [...ingredients];
    updated[index] = {
      ...updated[index],
      name: suggestion.name,
      unit: suggestion.unit_suggestion || '',
      is_vegan: suggestion.is_vegan,
      high_protein: suggestion.high_protein ?? false,
      high_fiber: suggestion.high_fiber ?? false,
      anti_inflammatory: suggestion.anti_inflammatory ?? false,
      high_sat_fat: suggestion.high_sat_fat ?? false,
      high_sugar: suggestion.high_sugar ?? false,
      high_sodium: suggestion.high_sodium ?? false,
      ultra_processed: suggestion.ultra_processed ?? false,
      high_calorie: suggestion.high_calorie ?? false,
    };
    setIngredients(updated);
    setActiveIngredientIndex(null);
    clearSuggestions();
  };

  const updateIngredient = (index: number, field: string, value: string) => {
    const updated = [...ingredients];
    updated[index] = { ...updated[index], [field]: value };
    setIngredients(updated);
  };

  const addIngredient = () => { setIngredients([...ingredients, { ...EMPTY_INGREDIENT }]); clearSuggestions(); };
  const removeIngredient = (index: number) => { setIngredients(ingredients.filter((_, i) => i !== index)); clearSuggestions(); };

  const handleUtensilNameChange = (index: number, value: string) => {
    const updated = [...utensils];
    updated[index] = { name: value };
    setUtensils(updated);
    setActiveUtensilIndex(index);
    searchUtensils(value);
  };

  const selectUtensilSuggestion = (index: number, suggestion: any) => {
    const updated = [...utensils];
    updated[index] = { name: suggestion.name };
    setUtensils(updated);
    setActiveUtensilIndex(null);
    clearUtensilSuggestions();
  };

  const addUtensil = () => setUtensils([...utensils, { ...EMPTY_UTENSIL }]);
  const removeUtensil = (index: number) => setUtensils(utensils.filter((_, i) => i !== index));

  const updateStep = (index: number, value: string) => {
    const updated = [...steps];
    updated[index] = value;
    setSteps(updated);
  };
  const addStep = () => setSteps([...steps, '']);
  const removeStep = (index: number) => setSteps(steps.filter((_, i) => i !== index));

  const reportMissingIngredient = async (name: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !name.trim()) return;
    await supabase.from('ingredient_requests').insert({ user_id: user.id, ingredient_name: name.trim() });
    alert(`"${name}" wurde zur Prüfung gemeldet. Danke!`);
  };

  const saveRecipe = async () => {
    if (!title.trim()) { setError('Bitte einen Titel eingeben'); return; }
    if (!prepTime || isNaN(parseInt(prepTime))) { setError('Bitte eine gültige Zubereitungszeit eingeben'); return; }

    if (!isPro) {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { count } = await supabase
          .from('recipes').select('id', { count: 'exact', head: true })
          .eq('created_by', user.id);
        if ((count ?? 0) >= 3) {
          (navigation as any).navigate('Paywall');
          return;
        }
      }
    }

    const validIngredients = ingredients.filter(i => i.name.trim());
    const validSteps = steps.map(s => s.trim()).filter(Boolean);
    const contentError = validateRecipeContent({
      title, description, ingredientCount: validIngredients.length, stepCount: validSteps.length,
    });
    if (contentError) { setError(contentError); return; }

    const vegan = validIngredients.length > 0 && validIngredients.every(i => i.is_vegan);
    const nonVeganNames = validIngredients.filter(i => !i.is_vegan).map(i => i.name.trim());
    const canBeVegan = vegan || (nonVeganNames.length > 0 && nonVeganNames.every(n => (veganAlternatives[n]?.length ?? 0) > 0));
    const nutritionFlags = {
      high_protein:      validIngredients.some(i => i.high_protein),
      high_fiber:        validIngredients.some(i => i.high_fiber),
      anti_inflammatory: validIngredients.some(i => i.anti_inflammatory),
      high_sat_fat:      validIngredients.some(i => i.high_sat_fat),
      high_sugar:        validIngredients.some(i => i.high_sugar),
      high_sodium:       validIngredients.some(i => i.high_sodium),
      ultra_processed:   validIngredients.some(i => i.ultra_processed),
      high_calorie:      validIngredients.some(i => i.high_calorie),
    };

    try {
      setSaving(true);
      setError(null);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: recipe, error: recipeError } = await supabase
        .from('recipes')
        .insert({
          title: title.trim(),
          description: description.trim() || null,
          prep_time: parseInt(prepTime),
          servings: parseInt(servings),
          created_by: user.id,
          image_url: null,
          vegan,
          can_be_vegan: canBeVegan,
          ...nutritionFlags,
        })
        .select()
        .single();

      if (recipeError) throw recipeError;

      await supabase.from('recipe_versions').insert({
        recipe_id: recipe.id, version_number: 1,
        title: title.trim(), description: description.trim() || null,
        prep_time: parseInt(prepTime), servings: parseInt(servings),
        vegan, can_be_vegan: canBeVegan,
      });

      if (validIngredients.length > 0) {
        await supabase.from('ingredients').insert(
          validIngredients.map((ingredient, index) => ({
            recipe_id: recipe.id, name: ingredient.name.trim(),
            amount: ingredient.amount ? parseFloat(ingredient.amount) : null,
            unit: ingredient.unit.trim() || null, sort_order: index,
            is_vegan: ingredient.is_vegan, is_required: true,
            high_protein: ingredient.high_protein,
            high_fiber: ingredient.high_fiber,
            anti_inflammatory: ingredient.anti_inflammatory,
            high_sat_fat: ingredient.high_sat_fat,
            high_sugar: ingredient.high_sugar,
            high_sodium: ingredient.high_sodium,
            ultra_processed: ingredient.ultra_processed,
            high_calorie: ingredient.high_calorie,
          }))
        );
      }

      const validUtensils = utensils.filter(u => u.name.trim());
      if (validUtensils.length > 0) {
        await supabase.from('utensils').insert(
          validUtensils.map((utensil, index) => ({
            recipe_id: recipe.id, name: utensil.name.trim(), sort_order: index,
          }))
        );
      }

      if (validSteps.length > 0) {
        await supabase.from('recipe_steps').insert(
          validSteps.map((instruction, index) => ({
            recipe_id: recipe.id, step_number: index + 1, instruction,
          }))
        );
      }

      if (canBeVegan && !vegan && altExclusions.size > 0) {
        const exclusionRows: any[] = [];
        for (const [ingName, alts] of Object.entries(veganAlternatives)) {
          for (const alt of alts) {
            if (altExclusions.has(alt.id)) {
              exclusionRows.push({ recipe_id: recipe.id, ingredient_name: ingName, alternative_suggestion_id: alt.id });
            }
          }
        }
        if (exclusionRows.length > 0) {
          await supabase.from('recipe_alternative_exclusions').insert(exclusionRows);
        }
      }

      if (imageBase64) {
        const publicUrl = await uploadImage(recipe.id, imageBase64);
        if (publicUrl) {
          await supabase.from('recipes').update({ image_url: publicUrl }).eq('id', recipe.id);
        }
      }

      navigation.goBack();
    } catch (err) {
      setError('Rezept konnte nicht gespeichert werden');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = [styles.input, { borderColor: theme.border, color: theme.text }];

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.bg }]} keyboardShouldPersistTaps="handled">
      <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={[styles.navBtn, { color: theme.text }]}>←</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Neues Rezept</Text>
        <TouchableOpacity onPress={saveRecipe} disabled={saving}>
          <Text style={[styles.navBtn, { color: theme.text }]}>{saving ? 'Speichert...' : 'Speichern'}</Text>
        </TouchableOpacity>
      </View>

      {error && <Text style={styles.errorText}>{error}</Text>}

      <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Bild</Text>
      <View style={[styles.section, { backgroundColor: theme.card }]}>
        <TouchableOpacity
          style={[styles.imageUploadButton, { borderColor: theme.border }]}
          onPress={async () => {
            const picked = await pickImage();
            if (picked) { setImageUri(picked.uri); setImageBase64(picked.base64); }
          }}
        >
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.previewImage} />
          ) : (
            <Text style={[styles.imageUploadText, { color: theme.subtext }]}>{uploading ? 'Lädt hoch...' : '📷 Bild auswählen'}</Text>
          )}
        </TouchableOpacity>
      </View>

      <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Allgemein</Text>
      <View style={[styles.section, { backgroundColor: theme.card }]}>
        <TextInput style={inputStyle} placeholder="Titel *" placeholderTextColor={theme.subtext} value={title} onChangeText={setTitle} />
        <TextInput style={[...inputStyle, styles.textArea]} placeholder="Beschreibung" placeholderTextColor={theme.subtext} value={description} onChangeText={setDescription} multiline numberOfLines={3} />
        <View style={styles.row}>
          <TextInput style={[...inputStyle, styles.halfInput]} placeholder="Zeit (Min) *" placeholderTextColor={theme.subtext} value={prepTime} onChangeText={setPrepTime} keyboardType="numeric" />
          <TextInput style={[...inputStyle, styles.halfInput]} placeholder="Portionen" placeholderTextColor={theme.subtext} value={servings} onChangeText={setServings} keyboardType="numeric" />
        </View>
      </View>

      <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Zutaten</Text>
      <View style={[styles.section, { backgroundColor: theme.card }]}>
        {ingredients.map((ingredient, index) => (
          <View key={index}>
            <View style={styles.ingredientRow}>
              <TextInput
                style={[...inputStyle, styles.ingredientName]}
                placeholder="Zutat suchen..."
                placeholderTextColor={theme.subtext}
                value={ingredient.name}
                onChangeText={(value) => handleIngredientNameChange(index, value)}
                onFocus={() => setActiveIngredientIndex(index)}
              />
              <TextInput style={[...inputStyle, styles.ingredientAmount]} placeholder="Menge" placeholderTextColor={theme.subtext} value={ingredient.amount} onChangeText={(value) => updateIngredient(index, 'amount', value)} keyboardType="numeric" />
              <TextInput style={[...inputStyle, styles.ingredientUnit]} placeholder="Einheit" placeholderTextColor={theme.subtext} value={ingredient.unit} onChangeText={(value) => updateIngredient(index, 'unit', value)} />
              {ingredients.length > 1 && (
                <TouchableOpacity onPress={() => removeIngredient(index)}>
                  <Text style={styles.removeButton}>✕</Text>
                </TouchableOpacity>
              )}
            </View>
            {activeIngredientIndex === index && suggestions.length > 0 && (
              <View style={[styles.suggestionsContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
                {suggestions.map(suggestion => (
                  <TouchableOpacity key={suggestion.id} style={[styles.suggestionItem, { borderBottomColor: theme.border }]} onPress={() => selectSuggestion(index, suggestion)}>
                    <View style={styles.suggestionLeft}>
                      {suggestion.is_category && (
                        <View style={styles.categoryBadge}>
                          <Text style={styles.categoryBadgeText}>Kategorie</Text>
                        </View>
                      )}
                      <Text style={[styles.suggestionText, { color: theme.text }]}>{suggestion.name}</Text>
                    </View>
                    {suggestion.unit_suggestion && <Text style={[styles.suggestionUnit, { color: theme.subtext }]}>{suggestion.unit_suggestion}</Text>}
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {activeIngredientIndex === index && ingredient.name.length >= 2 && suggestions.length === 0 && (
              <TouchableOpacity style={styles.reportButton} onPress={() => reportMissingIngredient(ingredient.name)}>
                <Text style={[styles.reportButtonText, { color: theme.subtext }]}>"{ingredient.name}" nicht gefunden – melden</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
        <TouchableOpacity style={[styles.addButton, { borderColor: theme.border }]} onPress={addIngredient}>
          <Text style={[styles.addButtonText, { color: theme.subtext }]}>+ Zutat hinzufügen</Text>
        </TouchableOpacity>
      </View>

      {Object.keys(veganAlternatives).length > 0 && (
        <>
          <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Vegane Alternativen</Text>
          <View style={[styles.section, { backgroundColor: theme.card }]}>
            <Text style={[styles.altHint, { color: theme.subtext }]}>
              Welche Tausche empfiehlst du für dein Rezept?
            </Text>
            {Object.entries(veganAlternatives).map(([ingredientName, alts]) => (
              <View key={ingredientName} style={styles.altIngredientBlock}>
                <Text style={[styles.altIngredientLabel, { color: theme.subtext }]}>{ingredientName}</Text>
                {alts.map(alt => {
                  const excluded = altExclusions.has(alt.id);
                  return (
                    <TouchableOpacity
                      key={alt.id}
                      style={[styles.altRow, {
                        borderColor: excluded ? '#e24b4a' : '#4A6B1E',
                        backgroundColor: excluded ? '#fff5f5' : '#f1f8e9',
                      }]}
                      onPress={() => setAltExclusions(prev => {
                        const next = new Set(prev);
                        if (next.has(alt.id)) next.delete(alt.id); else next.add(alt.id);
                        return next;
                      })}
                    >
                      <Text style={{ fontSize: 15, color: excluded ? '#e24b4a' : '#4A6B1E', marginRight: 8, width: 18 }}>
                        {excluded ? '✕' : '✓'}
                      </Text>
                      <Text style={[styles.altRowText, { color: theme.text }]}>
                        {alt.unit ? `${alt.unit} ` : ''}{alt.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>
        </>
      )}

      <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Utensilien</Text>
      <View style={[styles.section, { backgroundColor: theme.card }]}>
        {utensils.map((utensil, index) => (
          <View key={index}>
            <View style={styles.ingredientRow}>
              <TextInput
                style={[...inputStyle, { flex: 1, marginBottom: 0 }]}
                placeholder="Utensil suchen oder eingeben..."
                placeholderTextColor={theme.subtext}
                value={utensil.name}
                onChangeText={(value) => handleUtensilNameChange(index, value)}
                onFocus={() => setActiveUtensilIndex(index)}
              />
              {utensils.length > 1 && activeUtensilIndex !== index && (
                <TouchableOpacity onPress={() => removeUtensil(index)}>
                  <Text style={styles.removeButton}>✕</Text>
                </TouchableOpacity>
              )}
            </View>
            {activeUtensilIndex === index && utensilSuggestions.length > 0 && (
              <View style={[styles.suggestionsContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
                {utensilSuggestions.map(suggestion => (
                  <TouchableOpacity key={suggestion.id} style={[styles.suggestionItem, { borderBottomColor: theme.border }]} onPress={() => selectUtensilSuggestion(index, suggestion)}>
                    <Text style={[styles.suggestionText, { color: theme.text }]}>{suggestion.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        ))}
        <TouchableOpacity style={[styles.addButton, { borderColor: theme.border }]} onPress={addUtensil}>
          <Text style={[styles.addButtonText, { color: theme.subtext }]}>+ Utensil hinzufügen</Text>
        </TouchableOpacity>
      </View>

      <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Kochschritte</Text>
      <View style={[styles.section, { backgroundColor: theme.card }]}>
        {steps.map((step, index) => (
          <View key={index} style={styles.stepRow}>
            <Text style={[styles.stepNumber, { color: theme.subtext }]}>{index + 1}.</Text>
            <TextInput
              style={[inputStyle, styles.stepInput]}
              placeholder={`Schritt ${index + 1} beschreiben…`}
              placeholderTextColor={theme.subtext}
              value={step}
              onChangeText={(value) => updateStep(index, value)}
              multiline
            />
            {steps.length > 1 && (
              <TouchableOpacity onPress={() => removeStep(index)}>
                <Text style={styles.removeButton}>✕</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
        <TouchableOpacity style={[styles.addButton, { borderColor: theme.border }]} onPress={addStep}>
          <Text style={[styles.addButtonText, { color: theme.subtext }]}>+ Schritt hinzufügen</Text>
        </TouchableOpacity>
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 60, paddingBottom: 16, borderBottomWidth: 0.5 },
  navBtn: { fontSize: 16, fontWeight: '500' },
  headerTitle: { fontSize: 17, fontWeight: '500' },
  errorText: { color: '#e24b4a', fontSize: 14, padding: 16 },
  sectionTitle: { fontSize: 13, fontWeight: '500', marginBottom: 8, marginTop: 16, paddingHorizontal: 16, textTransform: 'uppercase', letterSpacing: 0.5 },
  section: { borderRadius: 12, marginHorizontal: 16, padding: 12, overflow: 'hidden' },
  input: { borderWidth: 1, borderRadius: 8, padding: 10, fontSize: 15, marginBottom: 8 },
  textArea: { minHeight: 80, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 8 },
  halfInput: { flex: 1 },
  ingredientRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  ingredientName: { flex: 3, marginBottom: 0 },
  ingredientAmount: { flex: 1.5, marginBottom: 0 },
  ingredientUnit: { flex: 1.5, marginBottom: 0 },
  removeButton: { fontSize: 16, color: '#e24b4a', paddingHorizontal: 4 },
  suggestionsContainer: { borderWidth: 1, borderRadius: 8, marginBottom: 8, overflow: 'hidden' },
  suggestionItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10, borderBottomWidth: 0.5 },
  suggestionLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  categoryBadge: { backgroundColor: '#e8f5e9', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  categoryBadgeText: { fontSize: 11, color: '#2e7d32', fontWeight: '500' },
  suggestionText: { fontSize: 15 },
  suggestionUnit: { fontSize: 13 },
  reportButton: { padding: 10, alignItems: 'center', marginBottom: 8 },
  reportButtonText: { fontSize: 13, textDecorationLine: 'underline' },
  addButton: { padding: 10, alignItems: 'center', borderWidth: 1, borderRadius: 8, borderStyle: 'dashed', marginTop: 4 },
  addButtonText: { fontSize: 14 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginBottom: 4 },
  stepNumber: { fontSize: 15, paddingTop: 12, width: 20 },
  stepInput: { flex: 1, marginBottom: 0, minHeight: 60, textAlignVertical: 'top' },
  imageUploadButton: { height: 180, borderWidth: 1, borderRadius: 8, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  imageUploadText: { fontSize: 16 },
  previewImage: { width: '100%', height: '100%' },
  altHint: { fontSize: 13, marginBottom: 12 },
  altIngredientBlock: { marginBottom: 12 },
  altIngredientLabel: { fontSize: 13, fontWeight: '500', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.3 },
  altRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, padding: 10, marginBottom: 6 },
  altRowText: { fontSize: 14, flex: 1 },
});
