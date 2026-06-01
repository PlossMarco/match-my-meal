import { View, Text, StyleSheet, Dimensions, ActivityIndicator, Modal, TouchableOpacity } from 'react-native';
import Swiper from 'react-native-deck-swiper';
import { useRecipes } from '../hooks/useRecipes';
import { Recipe } from '../types';
import { useSwipe } from '../hooks/useSwipe';
import { useState, useEffect } from 'react';
import { usePreferencesContext } from '../lib/PreferencesContext';

const { height } = Dimensions.get('window');

export const SwipeScreen = () => {
  const { preferences, hiddenRecipeIds, hideRecipe: hideRecipeInContext } = usePreferencesContext();
const { recipes, loading, error, reload } = useRecipes(preferences, hiddenRecipeIds);
const { handleSwipe, showHidePrompt, hideRecipe, dismissPrompt } = useSwipe(hideRecipeInContext);
  const [swiperKey, setSwiperKey] = useState(0);
  useEffect(() => {
  if (swiperKey > 0) {
    reload(true);
  }
}, [swiperKey]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#333" />
        <Text style={styles.loadingText}>Rezepte werden geladen...</Text>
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

  if (recipes.length === 0) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyText}>Keine Rezepte gefunden</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Was kochst du heute?</Text>
      <Swiper
      key={swiperKey}
        cards={recipes}
        renderCard={(recipe: Recipe) => (
          <View style={styles.card}>
            <View style={styles.imagePlaceholder}>
              <Text style={styles.emoji}>🍽️</Text>
            </View>
            <View style={styles.cardContent}>
              <Text style={styles.title}>{recipe.title}</Text>
              <View style={styles.tags}>
                <View style={styles.tag}>
                  <Text style={styles.tagText}>⏱ {recipe.prep_time} Min</Text>
                </View>
                {recipe.vegan && (
                  <View style={[styles.tag, styles.tagGreen]}>
                    <Text style={styles.tagText}>🌱 Vegan</Text>
                  </View>
                )}
                {recipe.vegetarian && !recipe.vegan && (
                  <View style={[styles.tag, styles.tagGreen]}>
                    <Text style={styles.tagText}>🥗 Vegetarisch</Text>
                  </View>
                )}
              </View>
            </View>
          </View>
        )}
        onSwipedRight={(index) => handleSwipe(recipes[index].id, 'left')}
        onSwipedLeft={(index) => handleSwipe(recipes[index].id, 'right')}
        onSwipedAll={() => {
  setSwiperKey(prev => prev + 1);
}}
        backgroundColor='transparent'
        stackSize={3}
        cardIndex={0}
        overlayLabels={{
          left: {
            title: '👎',
            style: {
              label: { fontSize: 60 },
              wrapper: {
                flexDirection: 'column',
                alignItems: 'flex-end',
                justifyContent: 'flex-start',
                marginTop: 20,
                marginLeft: -20,
              },
            },
          },
          right: {
            title: '👍',
            style: {
              label: { fontSize: 60 },
              wrapper: {
                flexDirection: 'column',
                alignItems: 'flex-start',
                justifyContent: 'flex-start',
                marginTop: 20,
                marginLeft: 20,
              },
            },
          },
        }}
      />
      <Modal visible={showHidePrompt} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Rezept ausblenden?</Text>
            <Text style={styles.modalText}>
              Du hast dieses Rezept mehrmals abgelehnt. Möchtest du es dauerhaft ausblenden?
            </Text>
            <TouchableOpacity style={styles.modalButton} onPress={hideRecipe}>
              <Text style={styles.modalButtonText}>Ja, ausblenden</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalButtonSecondary} onPress={dismissPrompt}>
              <Text style={styles.modalButtonSecondaryText}>Nein, behalten</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  },
  header: {
    fontSize: 22,
    fontWeight: '500',
    color: '#333',
    textAlign: 'center',
    marginTop: 60,
    marginBottom: 10,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#888',
  },
  errorText: {
    fontSize: 16,
    color: '#e24b4a',
  },
  emptyText: {
    fontSize: 16,
    color: '#888',
  },
  card: {
    height: height * 0.65,
    borderRadius: 20,
    backgroundColor: 'white',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
    overflow: 'hidden',
  },
  imagePlaceholder: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 80,
  },
  cardContent: {
    padding: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: '500',
    color: '#333',
    marginBottom: 12,
  },
  tags: {
    flexDirection: 'row',
    gap: 8,
  },
  tag: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  tagGreen: {
    backgroundColor: '#e8f5e9',
  },
  tagText: {
    fontSize: 13,
    color: '#555',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 24,
    width: '100%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '500',
    marginBottom: 12,
    color: '#333',
  },
  modalText: {
    fontSize: 15,
    color: '#666',
    marginBottom: 24,
    lineHeight: 22,
  },
  modalButton: {
    backgroundColor: '#333',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  modalButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '500',
  },
  modalButtonSecondary: {
    padding: 16,
    alignItems: 'center',
  },
  modalButtonSecondaryText: {
    color: '#888',
    fontSize: 16,
  },
});