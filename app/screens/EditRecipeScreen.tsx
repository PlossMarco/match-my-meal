import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Switch, ActivityIndicator, Image } from 'react-native';
import { useState, useEffect } from 'react';
import { useImageUpload } from '../hooks/useImageUpload';
import { supabase } from '../lib/supabase';import { useNavigation } from '@react-navigation/native';
import { useIngredientSuggestions } from '../hooks/useIngredientSuggestions';
import { useUtensilSuggestions } from '../hooks/useUtensilSuggestions';

export const EditRecipeScreen = ({ route }: any) => {
  const navigation = useNavigation();
  const { recipeId } = route.params;
  const { suggestions, searchIngredients, clearSuggestions } = useIngredientSuggestions();
  const { suggestions: utensilSuggestions, searchUtensils, clearSuggestions: clearUtensilSuggestions } = useUtensilSuggestions();
  const { pickImage, uploadImage } = useImageUpload();

  // Basis Rezeptfelder
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [prepTime, setPrepTime] = useState('');
  const [servings, setServings] = useState('2');

  // Bild – imageUri für Vorschau, imageBase64 nur gesetzt wenn neues Bild gewählt wurde
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [ingredients, setIngredients] = useState<any[]>([]);
  const [utensils, setUtensils] = useState<any[]>([]);
  const [activeIngredientIndex, setActiveIngredientIndex] = useState<number | null>(null);
  const [activeUtensilIndex, setActiveUtensilIndex] = useState<number | null>(null);
  const [dietFlags, setDietFlags] = useState({
    vegan: false, vegetarian: false, pescetarian: false,
    gluten_free: false, lactose_free: false, low_carb: false,
    keto: false, fructose_free: false, histamine_free: false,
    diabetes_friendly: false, halal: false, kosher: false,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Bestehendes Rezept laden
  useEffect(() => {
    const loadRecipe = async () => {
      try {
        const { data: recipe } = await supabase
          .from('recipes')
          .select('*')
          .eq('id', recipeId)
          .single();

        if (recipe) {
          setTitle(recipe.title);
          setDescription(recipe.description || '');
          setPrepTime(String(recipe.prep_time));
          setServings(String(recipe.servings));
          setDietFlags({
            vegan: recipe.vegan, vegetarian: recipe.vegetarian,
            pescetarian: recipe.pescetarian, gluten_free: recipe.gluten_free,
            lactose_free: recipe.lactose_free, low_carb: recipe.low_carb,
            keto: recipe.keto, fructose_free: recipe.fructose_free,
            histamine_free: recipe.histamine_free, diabetes_friendly: recipe.diabetes_friendly,
            halal: recipe.halal, kosher: recipe.kosher,
          });
          // Bestehendes Bild als Vorschau setzen
          if (recipe.image_url) setImageUri(recipe.image_url);
        }

        // Zutaten laden
        const { data: ingredientsData } = await supabase
          .from('ingredients')
          .select('*')
          .eq('recipe_id', recipeId)
          .order('sort_order');

        setIngredients(ingredientsData?.map(i => ({
          id: i.id,
          name: i.name,
          amount: i.amount ? String(i.amount) : '',
          unit: i.unit || '',
          is_vegan: i.is_vegan,
        })) || [{ name: '', amount: '', unit: '', is_vegan: true }]);

        // Utensilien laden
        const { data: utensilsData } = await supabase
          .from('utensils')
          .select('*')
          .eq('recipe_id', recipeId)
          .order('sort_order');

        setUtensils(utensilsData?.map(u => ({ id: u.id, name: u.name })) || [{ name: '' }]);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadRecipe();
  }, [recipeId]);

  // Zutat Name ändern und Autocomplete starten
  const handleIngredientNameChange = (index: number, value: string) => {
    const updated = [...ingredients];
    updated[index] = { ...updated[index], name: value };
    setIngredients(updated);
    setActiveIngredientIndex(index);
    searchIngredients(value);
  };

  // Zutat Vorschlag auswählen
  const selectSuggestion = (index: number, suggestion: any) => {
    const updated = [...ingredients];
    updated[index] = { ...updated[index], name: suggestion.name, unit: suggestion.unit_suggestion || '', is_vegan: suggestion.is_vegan };
    setIngredients(updated);
    setActiveIngredientIndex(null);
    clearSuggestions();
  };

  // Zutat Menge oder Einheit aktualisieren
  const updateIngredient = (index: number, field: string, value: string) => {
    const updated = [...ingredients];
    updated[index] = { ...updated[index], [field]: value };
    setIngredients(updated);
  };

  const addIngredient = () => { setIngredients([...ingredients, { name: '', amount: '', unit: '', is_vegan: true }]); clearSuggestions(); };
  const removeIngredient = (index: number) => { setIngredients(ingredients.filter((_, i) => i !== index)); };

  // Utensil Name ändern und Autocomplete starten
  const handleUtensilNameChange = (index: number, value: string) => {
    const updated = [...utensils];
    updated[index] = { ...updated[index], name: value };
    setUtensils(updated);
    setActiveUtensilIndex(index);
    searchUtensils(value);
  };

  // Utensil Vorschlag auswählen
  const selectUtensilSuggestion = (index: number, suggestion: any) => {
    const updated = [...utensils];
    updated[index] = { ...updated[index], name: suggestion.name };
    setUtensils(updated);
    setActiveUtensilIndex(null);
    clearUtensilSuggestions();
  };

  const addUtensil = () => setUtensils([...utensils, { name: '' }]);
  const removeUtensil = (index: number) => setUtensils(utensils.filter((_, i) => i !== index));
  const toggleDietFlag = (key: string) => setDietFlags(prev => ({ ...prev, [key]: !prev[key as keyof typeof prev] }));

  // Rezept speichern – neue Version erstellen
  const saveRecipe = async () => {
    if (!title.trim()) { setError('Bitte einen Titel eingeben'); return; }
    if (!prepTime || isNaN(parseInt(prepTime))) { setError('Bitte eine gültige Zubereitungszeit eingeben'); return; }

    try {
      setSaving(true);
      setError(null);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Aktuelle Versionen prüfen
      const { data: versions } = await supabase
        .from('recipe_versions')
        .select('*')
        .eq('recipe_id', recipeId)
        .order('score', { ascending: true });

      let nextVersionNumber = 1;
      if (versions && versions.length >= 2) {
        // Schlechtere Version löschen
        const worstVersion = versions[0];
        await supabase.from('recipe_versions').delete().eq('id', worstVersion.id);
        nextVersionNumber = worstVersion.version_number;
      } else if (versions) {
        nextVersionNumber = versions.length + 1;
      }

      // Rezept updaten
      await supabase.from('recipes').update({
        title: title.trim(),
        description: description.trim() || null,
        prep_time: parseInt(prepTime),
        servings: parseInt(servings),
        ...dietFlags,
      }).eq('id', recipeId);

      // Neue Version speichern
      await supabase.from('recipe_versions').insert({
        recipe_id: recipeId,
        version_number: nextVersionNumber,
        title: title.trim(),
        description: description.trim() || null,
        prep_time: parseInt(prepTime),
        servings: parseInt(servings),
        ...dietFlags,
      });

      // Alte Zutaten löschen und neue speichern
      await supabase.from('ingredients').delete().eq('recipe_id', recipeId);
      const validIngredients = ingredients.filter(i => i.name.trim());
      if (validIngredients.length > 0) {
        await supabase.from('ingredients').insert(
          validIngredients.map((ingredient, index) => ({
            recipe_id: recipeId,
            name: ingredient.name.trim(),
            amount: ingredient.amount ? parseFloat(ingredient.amount) : null,
            unit: ingredient.unit.trim() || null,
            sort_order: index,
            is_vegan: ingredient.is_vegan,
            is_required: true,
          }))
        );
      }

      // Alte Utensilien löschen und neue speichern
      await supabase.from('utensils').delete().eq('recipe_id', recipeId);
      const validUtensils = utensils.filter(u => u.name.trim());
      if (validUtensils.length > 0) {
        await supabase.from('utensils').insert(
          validUtensils.map((utensil, index) => ({
            recipe_id: recipeId,
            name: utensil.name.trim(),
            sort_order: index,
          }))
        );
      }

      // Neues Bild hochladen – nur wenn der User eins gewählt hat (imageBase64 gesetzt)
      // upsert im Hook überschreibt das alte Bild unter derselben recipe.id
      if (imageBase64) {
        const publicUrl = await uploadImage(recipeId, imageBase64);
        if (publicUrl) {
          // Cache-Buster anhängen – erzwingt Neuladen, da Dateiname (und damit URL) sonst gleich bleibt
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
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#333" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backButton}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Rezept bearbeiten</Text>
        <TouchableOpacity onPress={saveRecipe} disabled={saving}>
          <Text style={styles.saveButton}>{saving ? 'Speichert...' : 'Speichern'}</Text>
        </TouchableOpacity>
      </View>

      {error && <Text style={styles.errorText}>{error}</Text>}

      {/* Bild auswählen – Vorschau lokal oder bestehendes Bild, Upload erst beim Speichern */}
      <Text style={styles.sectionTitle}>Bild</Text>
      <View style={styles.section}>
        <TouchableOpacity
          style={styles.imageUploadButton}
          onPress={async () => {
            const picked = await pickImage();
            if (picked) {
              setImageUri(picked.uri);
              setImageBase64(picked.base64);
            }
          }}
        >
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.previewImage} />
          ) : (
            <Text style={styles.imageUploadText}>📷 Bild auswählen</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Basis Informationen */}
      <Text style={styles.sectionTitle}>Allgemein</Text>
      <View style={styles.section}>
        <TextInput style={styles.input} placeholder="Titel *" value={title} onChangeText={setTitle} />
        <TextInput style={[styles.input, styles.textArea]} placeholder="Beschreibung" value={description} onChangeText={setDescription} multiline numberOfLines={3} />
        <View style={styles.row}>
          <TextInput style={[styles.input, styles.halfInput]} placeholder="Zeit (Min) *" value={prepTime} onChangeText={setPrepTime} keyboardType="numeric" />
          <TextInput style={[styles.input, styles.halfInput]} placeholder="Portionen" value={servings} onChangeText={setServings} keyboardType="numeric" />
        </View>
      </View>

      {/* Zutaten mit Autocomplete */}
      <Text style={styles.sectionTitle}>Zutaten</Text>
      <View style={styles.section}>
        {ingredients.map((ingredient, index) => (
          <View key={index}>
            <View style={styles.ingredientRow}>
              <TextInput
                style={[styles.input, styles.ingredientName]}
                placeholder="Zutat suchen..."
                value={ingredient.name}
                onChangeText={(value) => handleIngredientNameChange(index, value)}
                onFocus={() => setActiveIngredientIndex(index)}
              />
              <TextInput
                style={[styles.input, styles.ingredientAmount]}
                placeholder="Menge"
                value={ingredient.amount}
                onChangeText={(value) => updateIngredient(index, 'amount', value)}
                keyboardType="numeric"
              />
              <TextInput
                style={[styles.input, styles.ingredientUnit]}
                placeholder="Einheit"
                value={ingredient.unit}
                onChangeText={(value) => updateIngredient(index, 'unit', value)}
              />
              {ingredients.length > 1 && (
                <TouchableOpacity onPress={() => removeIngredient(index)}>
                  <Text style={styles.removeButton}>✕</Text>
                </TouchableOpacity>
              )}
            </View>
            {activeIngredientIndex === index && suggestions.length > 0 && (
              <View style={styles.suggestionsContainer}>
                {suggestions.map(suggestion => (
                  <TouchableOpacity key={suggestion.id} style={styles.suggestionItem} onPress={() => selectSuggestion(index, suggestion)}>
                    <Text style={styles.suggestionText}>{suggestion.name}</Text>
                    {suggestion.unit_suggestion && <Text style={styles.suggestionUnit}>{suggestion.unit_suggestion}</Text>}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        ))}
        <TouchableOpacity style={styles.addButton} onPress={addIngredient}>
          <Text style={styles.addButtonText}>+ Zutat hinzufügen</Text>
        </TouchableOpacity>
      </View>

      {/* Utensilien */}
      <Text style={styles.sectionTitle}>Utensilien</Text>
      <View style={styles.section}>
        {utensils.map((utensil, index) => (
          <View key={index}>
            <View style={styles.ingredientRow}>
              <TextInput
                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                placeholder="Utensil suchen oder eingeben..."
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
              <View style={styles.suggestionsContainer}>
                {utensilSuggestions.map(suggestion => (
                  <TouchableOpacity key={suggestion.id} style={styles.suggestionItem} onPress={() => selectUtensilSuggestion(index, suggestion)}>
                    <Text style={styles.suggestionText}>{suggestion.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        ))}
        <TouchableOpacity style={styles.addButton} onPress={addUtensil}>
          <Text style={styles.addButtonText}>+ Utensil hinzufügen</Text>
        </TouchableOpacity>
      </View>

      {/* Diät Flags */}
      <Text style={styles.sectionTitle}>Eigenschaften</Text>
      <View style={styles.section}>
        {Object.entries({
          vegan: 'Vegan', vegetarian: 'Vegetarisch', pescetarian: 'Pescetarisch',
          gluten_free: 'Glutenfrei', lactose_free: 'Laktosefrei', low_carb: 'Low Carb',
          keto: 'Keto', fructose_free: 'Fruktosearm', histamine_free: 'Histaminarm',
          diabetes_friendly: 'Diabetesgerecht', halal: 'Halal', kosher: 'Koscher',
        }).map(([key, label]) => (
          <View style={styles.toggleRow} key={key}>
            <Text style={styles.toggleLabel}>{label}</Text>
            <Switch value={dietFlags[key as keyof typeof dietFlags]} onValueChange={() => toggleDietFlag(key)} />
          </View>
        ))}
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 60, paddingBottom: 16, backgroundColor: 'white', borderBottomWidth: 0.5, borderBottomColor: '#eee' },
  backButton: { fontSize: 24, color: '#333' },
  headerTitle: { fontSize: 17, fontWeight: '500', color: '#333' },
  saveButton: { fontSize: 16, color: '#333', fontWeight: '500' },
  errorText: { color: '#e24b4a', fontSize: 14, padding: 16 },
  sectionTitle: { fontSize: 13, fontWeight: '500', color: '#888', marginBottom: 8, marginTop: 16, paddingHorizontal: 16, textTransform: 'uppercase', letterSpacing: 0.5 },
  section: { backgroundColor: 'white', borderRadius: 12, marginHorizontal: 16, padding: 12, overflow: 'hidden' },
  input: { borderWidth: 1, borderColor: '#eee', borderRadius: 8, padding: 10, fontSize: 15, marginBottom: 8, color: '#333' },
  textArea: { minHeight: 80, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 8 },
  halfInput: { flex: 1 },
  ingredientRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  ingredientName: { flex: 3, marginBottom: 0 },
  ingredientAmount: { flex: 1.5, marginBottom: 0 },
  ingredientUnit: { flex: 1.5, marginBottom: 0 },
  removeButton: { fontSize: 16, color: '#e24b4a', paddingHorizontal: 4 },
  suggestionsContainer: { backgroundColor: 'white', borderWidth: 1, borderColor: '#eee', borderRadius: 8, marginBottom: 8, overflow: 'hidden' },
  suggestionItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10, borderBottomWidth: 0.5, borderBottomColor: '#eee' },
  suggestionText: { fontSize: 15, color: '#333' },
  suggestionUnit: { fontSize: 13, color: '#888' },
  addButton: { padding: 10, alignItems: 'center', borderWidth: 1, borderColor: '#eee', borderRadius: 8, borderStyle: 'dashed', marginTop: 4 },
  addButtonText: { fontSize: 14, color: '#888' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 0.5, borderBottomColor: '#eee' },
  toggleLabel: { fontSize: 15, color: '#333' },
  imageUploadButton: { height: 180, borderWidth: 1, borderColor: '#eee', borderRadius: 8, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  imageUploadText: { fontSize: 16, color: '#888' },
  previewImage: { width: '100%', height: '100%' },
});