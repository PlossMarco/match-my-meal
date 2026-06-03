import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Image } from 'react-native';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigation } from '@react-navigation/native';
import { useRating } from '../hooks/useRating';

export const RecipeDetailScreen = ({ route }: any) => {
  // Rezept ID wird beim Navigieren übergeben
  const { recipeId } = route.params;
  const [recipe, setRecipe] = useState<any>(null);
  const [ingredients, setIngredients] = useState<any[]>([]);
  const [utensils, setUtensils] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOwnRecipe, setIsOwnRecipe] = useState(false); // true = Rezept gehört dem eingeloggten User

  // Navigation Hook für Zurück Button
  const navigation = useNavigation();

  // Bewertungs-Hook – eigene Bewertung, Durchschnitt, Anzahl + Funktionen
  const { userRating, averageRating, ratingCount, submitRating, deleteRating } = useRating(recipeId);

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

        // Prüfen ob das Rezept dem eingeloggten User gehört
        const { data: { user } } = await supabase.auth.getUser();
        if (user && recipeData?.created_by === user.id) {
          setIsOwnRecipe(true);
        }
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

        {/* Bewertungs-Bereich */}
        <View style={styles.ratingBox}>
          {/* Durchschnitt + Anzahl */}
          {ratingCount > 0 ? (
            <Text style={styles.averageText}>
              ★ {averageRating.toFixed(1)} <Text style={styles.ratingCountText}>({ratingCount} {ratingCount === 1 ? 'Bewertung' : 'Bewertungen'})</Text>
            </Text>
          ) : (
            <Text style={styles.ratingCountText}>Noch keine Bewertungen</Text>
          )}

          {/* Eigene Rezepte kann man nicht bewerten – stattdessen Hinweis */}
          {isOwnRecipe ? (
            <Text style={styles.ownRecipeHint}>Dein eigenes Rezept kannst du nicht bewerten</Text>
          ) : (
            <>
              {/* Eigene Bewertung – antippbare Sterne */}
              <Text style={styles.yourRatingLabel}>Deine Bewertung</Text>
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map(n => (
                  <TouchableOpacity key={n} onPress={() => submitRating(n)} activeOpacity={0.7}>
                    <Text style={styles.star}>{n <= (userRating || 0) ? '★' : '☆'}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Entfernen – nur wenn der User schon bewertet hat */}
              {userRating && (
                <TouchableOpacity onPress={deleteRating}>
                  <Text style={styles.removeRating}>Bewertung entfernen</Text>
                </TouchableOpacity>
              )}
            </>
          )}
          </View>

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
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recipeImage: {
    height: 250,
    width: '100%',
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
  // Bewertungs-Bereich
  ratingBox: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  averageText: {
    fontSize: 18,
    fontWeight: '500',
    color: '#333',
  },
  ratingCountText: {
    fontSize: 14,
    color: '#888',
    fontWeight: '400',
  },
  yourRatingLabel: {
    fontSize: 14,
    color: '#666',
    marginTop: 14,
    marginBottom: 6,
  },
  starsRow: {
    flexDirection: 'row',
    gap: 4,
  },
  star: {
    fontSize: 32,
    color: '#f5a623', // Goldgelb für Sterne
  },
  removeRating: {
    fontSize: 13,
    color: '#888',
    textDecorationLine: 'underline',
    marginTop: 10,
  },
  ownRecipeHint: {
    fontSize: 14,
    color: '#888',
    marginTop: 12,
    fontStyle: 'italic',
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