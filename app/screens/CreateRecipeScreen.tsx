import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Switch, FlatList } from 'react-native';
import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigation } from '@react-navigation/native';
import { useIngredientSuggestions } from '../hooks/useIngredientSuggestions';
import { useUtensilSuggestions } from '../hooks/useUtensilSuggestions';

// Leere Zutat für den Startzustand
const EMPTY_INGREDIENT = { name: '', amount: '', unit: '', is_vegan: true };

// Leeres Utensil für den Startzustand
const EMPTY_UTENSIL = { name: '' };

export const CreateRecipeScreen = () => {
  const navigation = useNavigation();
  const { suggestions, searchIngredients, clearSuggestions } = useIngredientSuggestions();

  // Basis Rezeptfelder
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [prepTime, setPrepTime] = useState('');
  const [servings, setServings] = useState('2');
  const [activeUtensilIndex, setActiveUtensilIndex] = useState<number | null>(null);

  // Zutaten und Utensilien als Arrays
  const [ingredients, setIngredients] = useState([{ ...EMPTY_INGREDIENT }]);
  const [utensils, setUtensils] = useState([{ ...EMPTY_UTENSIL }]);
  const { suggestions: utensilSuggestions, searchUtensils, clearSuggestions: clearUtensilSuggestions } = useUtensilSuggestions();

  // Index der Zutat die gerade bearbeitet wird – für Autocomplete
  const [activeIngredientIndex, setActiveIngredientIndex] = useState<number | null>(null);

  // Diät Präferenzen des Rezepts
  const [dietFlags, setDietFlags] = useState({
    vegan: false,
    vegetarian: false,
    pescetarian: false,
    gluten_free: false,
    lactose_free: false,
    low_carb: false,
    keto: false,
    fructose_free: false,
    histamine_free: false,
    diabetes_friendly: false,
    halal: false,
    kosher: false,
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Zutat Name ändern und Autocomplete starten
  const handleIngredientNameChange = (index: number, value: string) => {
    const updated = [...ingredients];
    updated[index] = { ...updated[index], name: value };
    setIngredients(updated);
    setActiveIngredientIndex(index);
    searchIngredients(value);
  };

  // Vorschlag auswählen – Name und Einheit automatisch ausfüllen
  const selectSuggestion = (index: number, suggestion: any) => {
    const updated = [...ingredients];
    updated[index] = {
      ...updated[index],
      name: suggestion.name,
      unit: suggestion.unit_suggestion || '',
      is_vegan: suggestion.is_vegan,
    };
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

  // Zutat hinzufügen
  const addIngredient = () => {
    setIngredients([...ingredients, { ...EMPTY_INGREDIENT }]);
    clearSuggestions();
  };

  // Zutat entfernen
  const removeIngredient = (index: number) => {
    setIngredients(ingredients.filter((_, i) => i !== index));
    clearSuggestions();
  };

    // Utensil Name ändern und Autocomplete starten
    const handleUtensilNameChange = (index: number, value: string) => {
    const updated = [...utensils];
    updated[index] = { name: value };
    setUtensils(updated);
    setActiveUtensilIndex(index);
    searchUtensils(value);
    };

    // Utensil Vorschlag auswählen
    const selectUtensilSuggestion = (index: number, suggestion: any) => {
    const updated = [...utensils];
    updated[index] = { name: suggestion.name };
    setUtensils(updated);
    setActiveUtensilIndex(null);
    clearUtensilSuggestions();
    };

  // Utensil hinzufügen
  const addUtensil = () => {
    setUtensils([...utensils, { ...EMPTY_UTENSIL }]);
  };

  // Utensil entfernen
  const removeUtensil = (index: number) => {
    setUtensils(utensils.filter((_, i) => i !== index));
  };

  // Diät Flag umschalten
  const toggleDietFlag = (key: string) => {
    setDietFlags(prev => ({ ...prev, [key]: !prev[key as keyof typeof prev] }));
  };

  // Fehlermeldung für fehlende Zutaten aus der Datenbank melden
  const reportMissingIngredient = async (name: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !name.trim()) return;

    await supabase.from('ingredient_requests').insert({
      user_id: user.id,
      ingredient_name: name.trim(),
    });

    alert(`"${name}" wurde zur Prüfung gemeldet. Danke!`);
  };

  // Rezept speichern
  const saveRecipe = async () => {
    if (!title.trim()) {
      setError('Bitte einen Titel eingeben');
      return;
    }
    if (!prepTime || isNaN(parseInt(prepTime))) {
      setError('Bitte eine gültige Zubereitungszeit eingeben');
      return;
    }

    // Prüfen ob alle Zutaten aus der Datenbank stammen
    const validIngredients = ingredients.filter(i => i.name.trim());
    if (validIngredients.some(i => !i.is_vegan && !dietFlags.vegan)) {
      // Kein Fehler – nur Hinweis
    }

    try {
      setSaving(true);
      setError(null);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Rezept in recipes Tabelle speichern
      const { data: recipe, error: recipeError } = await supabase
        .from('recipes')
        .insert({
          title: title.trim(),
          description: description.trim() || null,
          prep_time: parseInt(prepTime),
          servings: parseInt(servings),
          is_user_recipe: true,
          created_by: user.id,
          ...dietFlags,
        })
        .select()
        .single();

      if (recipeError) throw recipeError;

      // Erste Version speichern
      await supabase.from('recipe_versions').insert({
        recipe_id: recipe.id,
        version_number: 1,
        title: title.trim(),
        description: description.trim() || null,
        prep_time: parseInt(prepTime),
        servings: parseInt(servings),
        ...dietFlags,
      });

      // Zutaten speichern
      if (validIngredients.length > 0) {
        await supabase.from('ingredients').insert(
          validIngredients.map((ingredient, index) => ({
            recipe_id: recipe.id,
            name: ingredient.name.trim(),
            amount: ingredient.amount ? parseFloat(ingredient.amount) : null,
            unit: ingredient.unit.trim() || null,
            sort_order: index,
            is_vegan: ingredient.is_vegan,
            is_required: true,
          }))
        );
      }

      // Utensilien speichern
      const validUtensils = utensils.filter(u => u.name.trim());
      if (validUtensils.length > 0) {
        await supabase.from('utensils').insert(
          validUtensils.map((utensil, index) => ({
            recipe_id: recipe.id,
            name: utensil.name.trim(),
            sort_order: index,
          }))
        );
      }

      navigation.goBack();
    } catch (err) {
      setError('Rezept konnte nicht gespeichert werden');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
      {/* Header mit Zurück und Speichern Button */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backButton}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Neues Rezept</Text>
        <TouchableOpacity onPress={saveRecipe} disabled={saving}>
          <Text style={styles.saveButton}>{saving ? 'Speichert...' : 'Speichern'}</Text>
        </TouchableOpacity>
      </View>

      {error && <Text style={styles.errorText}>{error}</Text>}

      {/* Basis Informationen */}
      <Text style={styles.sectionTitle}>Allgemein</Text>
      <View style={styles.section}>
        <TextInput
          style={styles.input}
          placeholder="Titel *"
          value={title}
          onChangeText={setTitle}
        />
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Beschreibung"
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={3}
        />
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.halfInput]}
            placeholder="Zeit (Min) *"
            value={prepTime}
            onChangeText={setPrepTime}
            keyboardType="numeric"
          />
          <TextInput
            style={[styles.input, styles.halfInput]}
            placeholder="Portionen"
            value={servings}
            onChangeText={setServings}
            keyboardType="numeric"
          />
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
            {/* Autocomplete Vorschläge */}
            {activeIngredientIndex === index && suggestions.length > 0 && (
              <View style={styles.suggestionsContainer}>
                {suggestions.map(suggestion => (
  <TouchableOpacity
    key={suggestion.id}
    style={styles.suggestionItem}
    onPress={() => selectSuggestion(index, suggestion)}
  >
    <View style={styles.suggestionLeft}>
      {suggestion.is_category && (
        <View style={styles.categoryBadge}>
          <Text style={styles.categoryBadgeText}>Kategorie</Text>
        </View>
      )}
      <Text style={styles.suggestionText}>{suggestion.name}</Text>
    </View>
    {suggestion.unit_suggestion && (
      <Text style={styles.suggestionUnit}>{suggestion.unit_suggestion}</Text>
    )}
  </TouchableOpacity>
))}
              </View>
            )}
            {/* Zutat melden wenn nicht gefunden */}
            {activeIngredientIndex === index &&
              ingredient.name.length >= 2 &&
              suggestions.length === 0 && (
              <TouchableOpacity
                style={styles.reportButton}
                onPress={() => reportMissingIngredient(ingredient.name)}
              >
                <Text style={styles.reportButtonText}>
                  "{ingredient.name}" nicht gefunden – melden
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
        <TouchableOpacity style={styles.addButton} onPress={addIngredient}>
          <Text style={styles.addButtonText}>+ Zutat hinzufügen</Text>
        </TouchableOpacity>
      </View>

      {/* Utensilien mit Autocomplete und freier Eingabe */}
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
            {/* Autocomplete Vorschläge */}
            {activeUtensilIndex === index && utensilSuggestions.length > 0 && (
              <View style={styles.suggestionsContainer}>
                {utensilSuggestions.map(suggestion => (
                  <TouchableOpacity
                    key={suggestion.id}
                    style={styles.suggestionItem}
                    onPress={() => selectUtensilSuggestion(index, suggestion)}
                  >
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
          vegan: 'Vegan',
          vegetarian: 'Vegetarisch',
          pescetarian: 'Pescetarisch',
          gluten_free: 'Glutenfrei',
          lactose_free: 'Laktosefrei',
          low_carb: 'Low Carb',
          keto: 'Keto',
          fructose_free: 'Fruktosearm',
          histamine_free: 'Histaminarm',
          diabetes_friendly: 'Diabetesgerecht',
          halal: 'Halal',
          kosher: 'Koscher',
        }).map(([key, label]) => (
          <View style={styles.toggleRow} key={key}>
            <Text style={styles.toggleLabel}>{label}</Text>
            <Switch
              value={dietFlags[key as keyof typeof dietFlags]}
              onValueChange={() => toggleDietFlag(key)}
            />
          </View>
        ))}
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  suggestionLeft: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 8,
  flex: 1,
},
categoryBadge: {
  backgroundColor: '#e8f5e9',
  paddingHorizontal: 6,
  paddingVertical: 2,
  borderRadius: 4,
},
categoryBadgeText: {
  fontSize: 11,
  color: '#2e7d32',
  fontWeight: '500',
},
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 60,
    paddingBottom: 16,
    backgroundColor: 'white',
    borderBottomWidth: 0.5,
    borderBottomColor: '#eee',
  },
  backButton: {
    fontSize: 24,
    color: '#333',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '500',
    color: '#333',
  },
  saveButton: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  errorText: {
    color: '#e24b4a',
    fontSize: 14,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '500',
    color: '#888',
    marginBottom: 8,
    marginTop: 16,
    paddingHorizontal: 16,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  section: {
    backgroundColor: 'white',
    borderRadius: 12,
    marginHorizontal: 16,
    padding: 12,
    overflow: 'hidden',
  },
  input: {
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 8,
    padding: 10,
    fontSize: 15,
    marginBottom: 8,
    color: '#333',
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  halfInput: {
    flex: 1,
  },
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  ingredientName: {
    flex: 3,
    marginBottom: 0,
  },
  ingredientAmount: {
    flex: 1.5,
    marginBottom: 0,
  },
  ingredientUnit: {
    flex: 1.5,
    marginBottom: 0,
  },
  removeButton: {
    fontSize: 16,
    color: '#e24b4a',
    paddingHorizontal: 4,
  },
  suggestionsContainer: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 8,
    marginBottom: 8,
    overflow: 'hidden',
  },
  suggestionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: '#eee',
  },
  suggestionText: {
    fontSize: 15,
    color: '#333',
  },
  suggestionUnit: {
    fontSize: 13,
    color: '#888',
  },
  reportButton: {
    padding: 10,
    alignItems: 'center',
    marginBottom: 8,
  },
  reportButtonText: {
    fontSize: 13,
    color: '#888',
    textDecorationLine: 'underline',
  },
  addButton: {
    padding: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 8,
    borderStyle: 'dashed',
    marginTop: 4,
  },
  addButtonText: {
    fontSize: 14,
    color: '#888',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: '#eee',
  },
  toggleLabel: {
    fontSize: 15,
    color: '#333',
  },
});