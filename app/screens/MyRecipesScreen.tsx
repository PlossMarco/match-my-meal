import { View, Text, StyleSheet, FlatList, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import { LogoWatermark } from '../components/LogoWatermark';
import { useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { Recipe } from '../types';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../lib/SettingsContext';
import { fonts } from '../lib/theme';

export const MyRecipesScreen = () => {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const navigation = useNavigation<any>();
  const theme = useTheme();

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
        .order('created_at', { ascending: false });

      if (error) throw error;
      setRecipes(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const deleteRecipe = (recipeId: string, title: string) => {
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
              const { error } = await supabase.from('recipes').delete().eq('id', recipeId);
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
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.text} />
      </View>
    );
  }

  if (recipes.length === 0) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <Text style={[styles.emptyText, { color: theme.text }]}>Noch keine eigenen Rezepte</Text>
        <Text style={[styles.emptySubtext, { color: theme.subtext }]}>Erstelle dein erstes Rezept im Erstellen Tab</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <LogoWatermark />
      <Text style={[styles.header, { color: theme.text }]}>Meine Rezepte</Text>
      <FlatList
        data={recipes}
        keyExtractor={(item: Recipe) => item.id}
        renderItem={({ item }) => (
          <View style={[styles.card, { backgroundColor: theme.card }]}>
            <TouchableOpacity
              style={styles.cardContent}
              onPress={() => navigation.navigate('RecipeDetail', { recipeId: item.id })}
            >
              <Text style={[styles.title, { color: theme.text }]}>{item.title}</Text>
              <Text style={[styles.prepTime, { color: theme.subtext }]}>⏱ {item.prep_time} Min</Text>
            </TouchableOpacity>
            <View style={[styles.actions, { borderTopColor: theme.border }]}>
              <TouchableOpacity
                style={[styles.actionButton, { borderRightColor: theme.border }]}
                onPress={() => navigation.navigate('EditRecipe', { recipeId: item.id })}
              >
                <Text style={[styles.editText, { color: theme.text }]}>Bearbeiten</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => deleteRecipe(item.id, item.title)}
              >
                <Text style={styles.deleteText}>Löschen</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, overflow: 'hidden' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  header: {
    fontFamily: fonts.display,
    fontSize: 22,
    textAlign: 'center',
    marginTop: 60,
    marginBottom: 16,
  },
  emptyText: { fontFamily: fonts.display, fontSize: 18, marginBottom: 8 },
  emptySubtext: { fontFamily: fonts.body, fontSize: 14, textAlign: 'center' },
  card: {
    borderRadius: 12,
    marginHorizontal: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    overflow: 'hidden',
  },
  cardContent: { padding: 16 },
  title: { fontFamily: fonts.display, fontSize: 18, marginBottom: 4 },
  prepTime: { fontFamily: fonts.body, fontSize: 14 },
  actions: { flexDirection: 'row', borderTopWidth: 0.5 },
  actionButton: { flex: 1, padding: 12, alignItems: 'center', borderRightWidth: 0.5 },
  editText: { fontFamily: fonts.bodyMedium, fontSize: 14 },
  deleteText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: '#e24b4a' },
});
