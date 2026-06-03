import { View, Text, StyleSheet, FlatList, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { Recipe } from '../types';
import { useNavigation, useFocusEffect } from '@react-navigation/native';


export const MyRecipesScreen = () => {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const navigation = useNavigation<any>();

  // Neu laden wenn Screen fokussiert wird – damit nach Bearbeiten die Liste aktuell ist
  useFocusEffect(
    useCallback(() => {
      loadMyRecipes();
    }, [])
  );

  const loadMyRecipes = async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('recipes')
        .select('*')
        .eq('created_by', user.id)
        .eq('is_user_recipe', true)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setRecipes(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const deleteRecipe = async (recipeId: string, title: string) => {
  // Bestätigung abfragen bevor gelöscht wird
  Alert.alert(
    'Rezept löschen',
    `Möchtest du "${title}" wirklich löschen? Das kann nicht rückgängig gemacht werden.`,
    [
      { text: 'Abbrechen', style: 'cancel' },
      {
        text: 'Löschen',
        style: 'destructive',
        onPress: async () => {
          try {
            const { error } = await supabase
              .from('recipes')
              .delete()
              .eq('id', recipeId);

            if (error) throw error;
            setRecipes(prev => prev.filter(r => r.id !== recipeId));
          } catch (err) {
            console.error(err);
          }
        },
      },
    ]
  );
};

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#333" />
      </View>
    );
  }

  if (recipes.length === 0) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyText}>Noch keine eigenen Rezepte</Text>
        <Text style={styles.emptySubtext}>Erstelle dein erstes Rezept im Erstellen Tab</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Meine Rezepte</Text>
      <FlatList
        data={recipes}
        keyExtractor={(item: Recipe) => item.id}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <TouchableOpacity
              style={styles.cardContent}
              onPress={() => navigation.navigate('RecipeDetail', { recipeId: item.id })}
            >
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.prepTime}>⏱ {item.prep_time} Min</Text>
            </TouchableOpacity>
            <View style={styles.actions}>
              {/* Bearbeiten Button */}
              <TouchableOpacity
                style={styles.editButton}
                onPress={() => navigation.navigate('EditRecipe', { recipeId: item.id })}
              >
                <Text style={styles.editButtonText}>Bearbeiten</Text>
              </TouchableOpacity>
              {/* Löschen Button */}
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() => deleteRecipe(item.id, item.title)}
              >
                <Text style={styles.deleteButtonText}>Löschen</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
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
    padding: 24,
  },
  header: {
    fontSize: 22,
    fontWeight: '500',
    color: '#333',
    textAlign: 'center',
    marginTop: 60,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#888',
    textAlign: 'center',
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 12,
    marginHorizontal: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    overflow: 'hidden',
  },
  cardContent: {
    padding: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '500',
    color: '#333',
    marginBottom: 4,
  },
  prepTime: {
    fontSize: 14,
    color: '#888',
  },
  actions: {
    flexDirection: 'row',
    borderTopWidth: 0.5,
    borderTopColor: '#eee',
  },
  editButton: {
    flex: 1,
    padding: 12,
    alignItems: 'center',
    borderRightWidth: 0.5,
    borderRightColor: '#eee',
  },
  editButtonText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  deleteButton: {
    flex: 1,
    padding: 12,
    alignItems: 'center',
  },
  deleteButtonText: {
    fontSize: 14,
    color: '#e24b4a',
    fontWeight: '500',
  },
});
