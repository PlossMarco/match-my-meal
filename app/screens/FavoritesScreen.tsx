import { View, Text, StyleSheet, FlatList, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useFavorites } from '../hooks/useFavorites';
import { Recipe } from '../types';
import { useNavigation } from '@react-navigation/native';

export const FavoritesScreen = () => {
  // Favoriten, Ladezustand und Fehler aus dem Hook holen
  const { favorites, loading, error } = useFavorites();

  // Navigation Hook – für Weiterleitung zum Detail Screen
  const navigation = useNavigation<any>();

  // Ladeindikator während Favoriten geladen werden
  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#333" />
      </View>
    );
  }

  // Fehlermeldung wenn Laden fehlgeschlagen
  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  // Leerer Zustand wenn noch keine Rezepte geliked wurden
  if (favorites.length === 0) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyText}>Noch keine Favoriten</Text>
        <Text style={styles.emptySubtext}>Swipe Rezepte nach rechts um sie hier zu speichern</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Meine Favoriten</Text>

      {/* FlatList ist performanter als ScrollView bei langen Listen
          da nur sichtbare Elemente gerendert werden */}
      <FlatList
        data={favorites}
        keyExtractor={(item: Recipe) => item.id} // Eindeutiger Key für React
        renderItem={({ item }) => (
          // TouchableOpacity macht die Karte antippbar – öffnet Detail Screen
          <TouchableOpacity
            style={styles.card}
            onPress={() => navigation.navigate('RecipeDetail', { recipeId: item.id })}
            activeOpacity={0.7}
          >
            <View style={styles.cardContent}>
              <Text style={styles.title}>{item.title}</Text>
              <View style={styles.tags}>
                {/* Zubereitungszeit immer anzeigen */}
                <View style={styles.tag}>
                  <Text style={styles.tagText}>⏱ {item.prep_time} Min</Text>
                </View>
                {/* Vegan Badge – nur wenn Rezept vegan ist */}
                {item.vegan && (
                  <View style={[styles.tag, styles.tagGreen]}>
                    <Text style={styles.tagText}>🌱 Vegan</Text>
                  </View>
                )}
                {/* Vegetarisch Badge – nur wenn vegetarisch aber nicht vegan */}
                {item.vegetarian && !item.vegan && (
                  <View style={[styles.tag, styles.tagGreen]}>
                    <Text style={styles.tagText}>🥗 Vegetarisch</Text>
                  </View>
                )}
              </View>
            </View>
          </TouchableOpacity>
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
  errorText: {
    fontSize: 16,
    color: '#e24b4a',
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
    elevation: 2, // Android Schatten
  },
  cardContent: {
    padding: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  tags: {
    flexDirection: 'row', // Tags nebeneinander
    gap: 8,
  },
  tag: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20, // Pill Form
  },
  tagGreen: {
    backgroundColor: '#e8f5e9', // Grüner Hintergrund für vegan/vegetarisch
  },
  tagText: {
    fontSize: 12,
    color: '#555',
  },
});