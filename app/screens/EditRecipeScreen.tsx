import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, Image } from 'react-native';
import { useState, useEffect } from 'react';
import { useImageUpload } from '../hooks/useImageUpload';
import { supabase } from '../lib/supabase';
import { useNavigation } from '@react-navigation/native';
import { useIngredientSuggestions } from '../hooks/useIngredientSuggestions';
import { useUtensilSuggestions } from '../hooks/useUtensilSuggestions';
import { useTheme } from '../lib/SettingsContext';
import { RecipeVersion } from '../types';

export const EditRecipeScreen = ({ route }: any) => {
  const navigation = useNavigation();
  const theme = useTheme();
  const { recipeId } = route.params;
  const { suggestions, searchIngredients, clearSuggestions } = useIngredientSuggestions();
  const { suggestions: utensilSuggestions, searchUtensils, clearSuggestions: clearUtensilSuggestions } = useUtensilSuggestions();
  const { pickImage, uploadImage } = useImageUpload();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [prepTime, setPrepTime] = useState('');
  const [servings, setServings] = useState('2');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [ingredients, setIngredients] = useState<any[]>([]);
  const [utensils, setUtensils] = useState<any[]>([]);
  const [steps, setSteps] = useState<string[]>(['']);
  const [activeIngredientIndex, setActiveIngredientIndex] = useState<number | null>(null);
  const [activeUtensilIndex, setActiveUtensilIndex] = useState<number | null>(null);
  const [versions, setVersions] = useState<RecipeVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadRecipe = async () => {
      try {
        const { data: recipe } = await supabase
          .from('recipes').select('*').eq('id', recipeId).single();

        if (recipe) {
          setTitle(recipe.title);
          setDescription(recipe.description || '');
          setPrepTime(String(recipe.prep_time));
          setServings(String(recipe.servings));
          if (recipe.image_url) setImageUri(recipe.image_url);
        }

        const { data: ingredientsData } = await supabase
          .from('ingredients').select('*').eq('recipe_id', recipeId).order('sort_order');

        setIngredients(ingredientsData?.map(i => ({
          id: i.id, name: i.name,
          amount: i.amount ? String(i.amount) : '',
          unit: i.unit || '',
          is_vegan: i.is_vegan,
          high_protein: i.high_protein ?? false,
          high_fiber: i.high_fiber ?? false,
          anti_inflammatory: i.anti_inflammatory ?? false,
          high_sat_fat: i.high_sat_fat ?? false,
          high_sugar: i.high_sugar ?? false,
          high_sodium: i.high_sodium ?? false,
          ultra_processed: i.ultra_processed ?? false,
          high_calorie: i.high_calorie ?? false,
        })) || [{ name: '', amount: '', unit: '', is_vegan: true }]);

        const { data: utensilsData } = await supabase
          .from('utensils').select('*').eq('recipe_id', recipeId).order('sort_order');

        setUtensils(utensilsData?.map(u => ({ id: u.id, name: u.name })) || [{ name: '' }]);

        const { data: stepsData } = await supabase
          .from('recipe_steps').select('*').eq('recipe_id', recipeId).order('step_number');

        setSteps(stepsData && stepsData.length > 0 ? stepsData.map(s => s.instruction) : ['']);

        const { data: versionsData } = await supabase
          .from('recipe_versions').select('*').eq('recipe_id', recipeId).order('created_at', { ascending: false });

        setVersions((versionsData ?? []) as RecipeVersion[]);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    loadRecipe();
  }, [recipeId]);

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

  const addIngredient = () => { setIngredients([...ingredients, { name: '', amount: '', unit: '', is_vegan: true }]); clearSuggestions(); };
  const removeIngredient = (index: number) => { setIngredients(ingredients.filter((_, i) => i !== index)); };

  const handleUtensilNameChange = (index: number, value: string) => {
    const updated = [...utensils];
    updated[index] = { ...updated[index], name: value };
    setUtensils(updated);
    setActiveUtensilIndex(index);
    searchUtensils(value);
  };

  const selectUtensilSuggestion = (index: number, suggestion: any) => {
    const updated = [...utensils];
    updated[index] = { ...updated[index], name: suggestion.name };
    setUtensils(updated);
    setActiveUtensilIndex(null);
    clearUtensilSuggestions();
  };

  const addUtensil = () => setUtensils([...utensils, { name: '' }]);
  const removeUtensil = (index: number) => setUtensils(utensils.filter((_, i) => i !== index));

  const restoreVersion = (version: RecipeVersion) => {
    setTitle(version.title);
    setDescription(version.description ?? '');
    setPrepTime(String(version.prep_time));
    setServings(String(version.servings));
  };

  const updateStep = (index: number, value: string) => {
    const updated = [...steps];
    updated[index] = value;
    setSteps(updated);
  };
  const addStep = () => setSteps([...steps, '']);
  const removeStep = (index: number) => setSteps(steps.filter((_, i) => i !== index));

  const saveRecipe = async () => {
    if (!title.trim()) { setError('Bitte einen Titel eingeben'); return; }
    if (!prepTime || isNaN(parseInt(prepTime))) { setError('Bitte eine gültige Zubereitungszeit eingeben'); return; }

    const validIngredients = ingredients.filter(i => i.name.trim());
    const vegan = validIngredients.length > 0 && validIngredients.every(i => i.is_vegan);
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

      const { data: versions } = await supabase
        .from('recipe_versions').select('*').eq('recipe_id', recipeId).order('score', { ascending: true });

      let nextVersionNumber = 1;
      if (versions && versions.length >= 2) {
        const worstVersion = versions[0];
        await supabase.from('recipe_versions').delete().eq('id', worstVersion.id);
        nextVersionNumber = worstVersion.version_number;
      } else if (versions) {
        nextVersionNumber = versions.length + 1;
      }

      await supabase.from('recipes').update({
        title: title.trim(),
        description: description.trim() || null,
        prep_time: parseInt(prepTime),
        servings: parseInt(servings),
        vegan, can_be_vegan: vegan,
        ...nutritionFlags,
      }).eq('id', recipeId);

      await supabase.from('recipe_versions').insert({
        recipe_id: recipeId, version_number: nextVersionNumber,
        title: title.trim(), description: description.trim() || null,
        prep_time: parseInt(prepTime), servings: parseInt(servings),
        vegan, can_be_vegan: vegan,
      });

      await supabase.from('ingredients').delete().eq('recipe_id', recipeId);
      if (validIngredients.length > 0) {
        await supabase.from('ingredients').insert(
          validIngredients.map((ingredient, index) => ({
            recipe_id: recipeId, name: ingredient.name.trim(),
            amount: ingredient.amount ? parseFloat(ingredient.amount) : null,
            unit: ingredient.unit.trim() || null,
            sort_order: index, is_vegan: ingredient.is_vegan, is_required: true,
            high_protein: ingredient.high_protein ?? false,
            high_fiber: ingredient.high_fiber ?? false,
            anti_inflammatory: ingredient.anti_inflammatory ?? false,
            high_sat_fat: ingredient.high_sat_fat ?? false,
            high_sugar: ingredient.high_sugar ?? false,
            high_sodium: ingredient.high_sodium ?? false,
            ultra_processed: ingredient.ultra_processed ?? false,
            high_calorie: ingredient.high_calorie ?? false,
          }))
        );
      }

      await supabase.from('utensils').delete().eq('recipe_id', recipeId);
      const validUtensils = utensils.filter(u => u.name.trim());
      if (validUtensils.length > 0) {
        await supabase.from('utensils').insert(
          validUtensils.map((utensil, index) => ({ recipe_id: recipeId, name: utensil.name.trim(), sort_order: index }))
        );
      }

      await supabase.from('recipe_steps').delete().eq('recipe_id', recipeId);
      const validSteps = steps.map(s => s.trim()).filter(Boolean);
      if (validSteps.length > 0) {
        await supabase.from('recipe_steps').insert(
          validSteps.map((instruction, index) => ({
            recipe_id: recipeId, step_number: index + 1, instruction,
          }))
        );
      }

      if (imageBase64) {
        const publicUrl = await uploadImage(recipeId, imageBase64);
        if (publicUrl) {
          const bustedUrl = `${publicUrl}?v=${Date.now()}`;
          await supabase.from('recipes').update({ image_url: bustedUrl }).eq('id', recipeId);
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

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.text} />
      </View>
    );
  }

  const inputStyle = [styles.input, { borderColor: theme.border, color: theme.text }];

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.bg }]} keyboardShouldPersistTaps="handled">
      <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={[styles.navBtn, { color: theme.text }]}>←</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Rezept bearbeiten</Text>
        <TouchableOpacity onPress={saveRecipe} disabled={saving}>
          <Text style={[styles.navBtn, { color: theme.text }]}>{saving ? 'Speichert...' : 'Speichern'}</Text>
        </TouchableOpacity>
      </View>

      {error && <Text style={styles.errorText}>{error}</Text>}

      {versions.length > 0 && (
        <>
          <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Versionsverlauf</Text>
          <View style={[styles.section, { backgroundColor: theme.card }]}>
            {versions.map((v, i) => {
              const d = new Date(v.created_at);
              const label = `V ${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
              return (
                <View
                  key={v.id}
                  style={[styles.versionRow, i < versions.length - 1 && { borderBottomWidth: 0.5, borderBottomColor: theme.border }]}
                >
                  <View style={styles.versionInfo}>
                    <Text style={[styles.versionLabel, { color: theme.text }]}>{label}</Text>
                    <Text style={[styles.versionMeta, { color: theme.subtext }]}>{v.title}</Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.versionLoadBtn, { borderColor: theme.border }]}
                    onPress={() => restoreVersion(v)}
                  >
                    <Text style={[styles.versionLoadBtnText, { color: theme.text }]}>Laden</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        </>
      )}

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
            <Text style={[styles.imageUploadText, { color: theme.subtext }]}>📷 Bild auswählen</Text>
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
                    <Text style={[styles.suggestionText, { color: theme.text }]}>{suggestion.name}</Text>
                    {suggestion.unit_suggestion && <Text style={[styles.suggestionUnit, { color: theme.subtext }]}>{suggestion.unit_suggestion}</Text>}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        ))}
        <TouchableOpacity style={[styles.addButton, { borderColor: theme.border }]} onPress={addIngredient}>
          <Text style={[styles.addButtonText, { color: theme.subtext }]}>+ Zutat hinzufügen</Text>
        </TouchableOpacity>
      </View>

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
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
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
  suggestionText: { fontSize: 15 },
  suggestionUnit: { fontSize: 13 },
  addButton: { padding: 10, alignItems: 'center', borderWidth: 1, borderRadius: 8, borderStyle: 'dashed', marginTop: 4 },
  addButtonText: { fontSize: 14 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginBottom: 4 },
  stepNumber: { fontSize: 15, paddingTop: 12, width: 20 },
  stepInput: { flex: 1, marginBottom: 0, minHeight: 60, textAlignVertical: 'top' },
  imageUploadButton: { height: 180, borderWidth: 1, borderRadius: 8, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  imageUploadText: { fontSize: 16 },
  previewImage: { width: '100%', height: '100%' },
  versionRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  versionInfo: { flex: 1 },
  versionLabel: { fontSize: 15, fontWeight: '500' },
  versionMeta: { fontSize: 13, marginTop: 2 },
  versionLoadBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8, borderWidth: 1 },
  versionLoadBtnText: { fontSize: 14, fontWeight: '500' },
});
