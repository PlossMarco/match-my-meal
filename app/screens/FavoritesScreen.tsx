import { View, Text, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { useFavorites } from '../hooks/useFavorites';
import { Recipe } from '../types';

export const FavoritesScreen = () => {
  const { favorites, loading, error } = useFavorites();

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#333" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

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
      <FlatList
        data={favorites}
        keyExtractor={(item: Recipe) => item.id}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardContent}>
              <Text style={styles.title}>{item.title}</Text>
              <View style={styles.tags}>
                <View style={styles.tag}>
                  <Text style={styles.tagText}>⏱ {item.prep_time} Min</Text>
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
    elevation: 2,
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
    flexDirection: 'row',
    gap: 8,
  },
  tag: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  tagGreen: {
    backgroundColor: '#e8f5e9',
  },
  tagText: {
    fontSize: 12,
    color: '#555',
  },
});