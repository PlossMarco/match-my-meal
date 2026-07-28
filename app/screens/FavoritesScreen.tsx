import { View, Text, StyleSheet, FlatList, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import { LogoWatermark } from '../components/LogoWatermark';
import { useFavorites } from '../hooks/useFavorites';
import { Recipe } from '../types';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useCallback } from 'react';
import { useTheme } from '../lib/SettingsContext';
import { usePreferencesContext } from '../lib/PreferencesContext';
import { fonts } from '../lib/theme';
import { useHealthData } from '../hooks/useHealthData';
import { sortFavoritesByExertion } from '../lib/exertionSuggestions';

export const FavoritesScreen = () => {
  const { favorites, loading, error, removeFavorite, refresh } = useFavorites();

  useFocusEffect(useCallback(() => { refresh(); }, []));
  const { removeFavoriteRecipeId } = usePreferencesContext();
  const navigation = useNavigation<any>();
  const theme = useTheme();
  const health = useHealthData();

  const showSuggestions = health.isAvailable && health.hasPermission && health.exertionLevel !== null && favorites.length > 0;
  const suggestions = showSuggestions ? sortFavoritesByExertion(favorites, health.exertionLevel!).slice(0, 3) : [];

  const confirmRemove = (id: string) => {
    Alert.alert(
      'Aus Favoriten entfernen?',
      'Möchtest du dieses Rezept aus deinen Favoriten löschen?',
      [
        { text: 'Abbrechen', style: 'cancel' },
        {
          text: 'Entfernen',
          style: 'destructive',
          onPress: async () => {
            await removeFavorite(id);
            removeFavoriteRecipeId(id);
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

  if (error) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  if (favorites.length === 0) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <Text style={[styles.emptyText, { color: theme.text }]}>Noch keine Favoriten</Text>
        <Text style={[styles.emptySubtext, { color: theme.subtext }]}>Swipe Rezepte nach rechts um sie hier zu speichern</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <LogoWatermark />
      <Text style={[styles.header, { color: theme.text }]}>Meine Favoriten</Text>
      <FlatList
        data={favorites}
        keyExtractor={(item: Recipe) => item.id}
        ListHeaderComponent={showSuggestions ? (
          <View style={styles.suggestionsBlock}>
            <Text style={[styles.suggestionsTitle, { color: theme.subtext }]}>Passend zu deiner heutigen Aktivität</Text>
            {suggestions.map(item => (
              <TouchableOpacity
                key={item.id}
                style={[styles.suggestionCard, { backgroundColor: theme.card }]}
                onPress={() => navigation.navigate('RecipeDetail', { recipeId: item.id })}
                activeOpacity={0.7}
              >
                <Text style={[styles.suggestionTitle, { color: theme.text }]}>{item.title}</Text>
                <Text style={[styles.suggestionMeta, { color: theme.subtext }]}>⏱ {item.prep_time} Min</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
        renderItem={({ item }) => (
          <View style={[styles.card, { backgroundColor: theme.card }]}>
            <TouchableOpacity
              style={styles.cardMain}
              onPress={() => navigation.navigate('RecipeDetail', { recipeId: item.id })}
              activeOpacity={0.7}
            >
              <View style={styles.cardContent}>
                <Text style={[styles.title, { color: theme.text }]}>{item.title}</Text>
                <View style={styles.tags}>
                  <View style={[styles.tag, { backgroundColor: theme.bg }]}>
                    <Text style={[styles.tagText, { color: theme.subtext }]}>⏱ {item.prep_time} Min</Text>
                  </View>
                  {item.vegan && (
                    <View style={[styles.tag, styles.tagGreen]}>
                      <Text style={styles.tagText}>🌱 Vegan</Text>
                    </View>
                  )}
                  {item.vegetarian && !item.vegan && (
                    <View style={[styles.tag, styles.tagGreen]}>
                      <Text style={styles.tagText}>🥗 Vegetarisch</Text>
                    </View>
                  )}
                </View>
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.removeBtn, { borderLeftColor: theme.border }]}
              onPress={() => confirmRemove(item.id)}
              activeOpacity={0.6}
            >
              <Text style={styles.removeBtnText}>✕</Text>
            </TouchableOpacity>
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
  errorText: { fontFamily: fonts.body, fontSize: 16, color: '#e24b4a' },
  emptyText: { fontFamily: fonts.display, fontSize: 18, marginBottom: 8 },
  emptySubtext: { fontFamily: fonts.body, fontSize: 14, textAlign: 'center' },
  card: {
    borderRadius: 12,
    marginHorizontal: 16,
    marginBottom: 12,
    flexDirection: 'row',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    overflow: 'hidden',
  },
  cardMain: { flex: 1 },
  cardContent: { padding: 16 },
  title: { fontFamily: fonts.display, fontSize: 18, marginBottom: 8 },
  tags: { flexDirection: 'row', gap: 8 },
  tag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  tagGreen: { backgroundColor: '#e8f5e9' },
  tagText: { fontFamily: fonts.body, fontSize: 12, color: '#555' },
  removeBtn: {
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 0.5,
  },
  removeBtnText: { fontSize: 18, color: '#e24b4a' },
  suggestionsBlock: { marginBottom: 20 },
  suggestionsTitle: {
    fontFamily: fonts.label, fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5,
    paddingHorizontal: 16, marginBottom: 8,
  },
  suggestionCard: {
    borderRadius: 12, marginHorizontal: 16, marginBottom: 8, padding: 14,
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, elevation: 2,
  },
  suggestionTitle: { fontFamily: fonts.display, fontSize: 16, marginBottom: 4 },
  suggestionMeta: { fontFamily: fonts.body, fontSize: 12 },
});
