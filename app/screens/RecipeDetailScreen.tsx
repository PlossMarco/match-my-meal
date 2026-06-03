import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Image } from 'react-native';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigation } from '@react-navigation/native';

export const RecipeDetailScreen = ({ route }: any) => {
  // Rezept ID wird beim Navigieren übergeben
  const { recipeId } = route.params;
  const [recipe, setRecipe] = useState<any>(null);
  const [ingredients, setIngredients] = useState<any[]>([]);
  const [utensils, setUtensils] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Navigation Hook für Zurück Button
  const navigation = useNavigation();

  useEffect(() => {
    const loadRecipeDetails = async () => {
      try {
        // Rezept laden
        const { data: recipeData } = await supabase
          .from('recipes')
          .select('*')
          .eq('id', recipeId)
          .single();

        // Zutaten laden
        const { data: ingredientsData } = await supabase
          .from('ingredients')
          .select('*')
          .eq('recipe_id', recipeId)
          .order('sort_order');

        // Utensilien laden
        const { data: utensilsData } = await supabase
          .from('utensils')
          .select('*')
          .eq('recipe_id', recipeId)
          .order('sort_order');

        setRecipe(recipeData);
        setIngredients(ingredientsData || []);
        setUtensils(utensilsData || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadRecipeDetails();
  }, [recipeId]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#333" />
      </View>
    );
  }

  if (!recipe) {
    return (
      <View style={styles.centered}>
        <Text>Rezept nicht gefunden</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      {/* Bild Bereich mit Zurück Button darüber */}
      <View>
        {/* Rezeptbild oder Platzhalter */}
        {recipe.image_url ? (
          <Image source={{ uri: recipe.image_url }} style={styles.recipeImage} />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Text style={styles.emoji}>🍽️</Text>
          </View>  
        )}

        {/* Zurück Button – absolut positioniert über dem Bild */}
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        {/* Name und Zubereitungszeit */}
        <Text style={styles.title}>{recipe.title}</Text>
        <Text style={styles.prepTime}>⏱ {recipe.prep_time} Minuten</Text>

        {/* Beschreibung */}
        {recipe.description && (
          <Text style={styles.description}>{recipe.description}</Text>
        )}

        {/* Zutaten – nur anzeigen wenn vorhanden */}
        {ingredients.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Zutaten</Text>
            {ingredients.map(ingredient => (
              <View style={styles.listItem} key={ingredient.id}>
                <Text style={styles.bullet}>•</Text>
                <Text style={styles.listText}>
                  {ingredient.amount && `${ingredient.amount} `}
                  {ingredient.unit && `${ingredient.unit} `}
                  {ingredient.name}
                </Text>
              </View>
            ))}
          </>
        )}

        {/* Utensilien – nur anzeigen wenn vorhanden */}
        {utensils.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Utensilien</Text>
            {utensils.map(utensil => (
              <View style={styles.listItem} key={utensil.id}>
                <Text style={styles.bullet}>•</Text>
                <Text style={styles.listText}>{utensil.name}</Text>
              </View>
            ))}
          </>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  recipeImage: {
  height: 250,
  width: '100%',
},
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imagePlaceholder: {
    height: 250,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 80,
  },
  // Absolut positioniert über dem Bild
  backButton: {
    position: 'absolute',
    top: 50,
    left: 16,
    backgroundColor: 'white',
    borderRadius: 20,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    zIndex: 10,
  },
  backButtonText: {
    fontSize: 20,
    color: '#333',
  },
  content: {
    padding: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  prepTime: {
    fontSize: 16,
    color: '#888',
    marginBottom: 16,
  },
  description: {
    fontSize: 15,
    color: '#555',
    lineHeight: 22,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '500',
    color: '#333',
    marginBottom: 12,
    marginTop: 8,
  },
  listItem: {
    flexDirection: 'row',
    marginBottom: 8,
    alignItems: 'flex-start',
  },
  bullet: {
    fontSize: 16,
    color: '#888',
    marginRight: 8,
    marginTop: 2,
  },
  listText: {
    fontSize: 15,
    color: '#444',
    flex: 1,
  },
});