import { View, Text, StyleSheet, Dimensions, ActivityIndicator, Modal, TouchableOpacity, Image } from 'react-native';
import Swiper from 'react-native-deck-swiper';
import { useRecipes } from '../hooks/useRecipes';
import { Recipe } from '../types';
import { useSwipe } from '../hooks/useSwipe';
import { useState, useEffect, useMemo } from 'react';
import { usePreferencesContext } from '../lib/PreferencesContext';
import { useNavigation } from '@react-navigation/native';

// Bildschirmhöhe für die Kartengröße
const { height } = Dimensions.get('window');

export const SwipeScreen = () => {
  const {
    preferences,
    hiddenRecipeIds,
    hideRecipe: hideRecipeInContext,
    favoriteRecipeIds,
    addFavoriteRecipeId,
  } = usePreferencesContext();

  const [hideFavorites, setHideFavorites] = useState(false);

  // Wenn Toggle aktiv: Favoriten-IDs zur Ausblend-Liste hinzufügen
  const exclusionIds = useMemo(
    () => hideFavorites ? [...hiddenRecipeIds, ...favoriteRecipeIds] : hiddenRecipeIds,
    [hideFavorites, hiddenRecipeIds, favoriteRecipeIds],
  );

  const { recipes, loading, error, reload } = useRecipes(preferences, exclusionIds);

  const { handleSwipe, showHidePrompt, hideRecipe, dismissPrompt } = useSwipe(
    hideRecipeInContext,
    addFavoriteRecipeId,
  );

  // Key für den Swiper – bei Änderung wird der Swiper komplett neu erstellt
  const [swiperKey, setSwiperKey] = useState(0);

  // Navigation Hook – für Weiterleitung zum Detail Screen
  const navigation = useNavigation<any>();

  // Wenn swiperKey sich ändert (alle Karten geswiped) Rezepte neu laden
  // swiperKey > 0 verhindert unnötigen Reload beim ersten Laden
  useEffect(() => {
    if (swiperKey > 0) {
      reload(true); // true = kein Ladeindikator beim Reload
    }
  }, [swiperKey]);

  // Ladeindikator beim ersten Laden
  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#333" />
        <Text style={styles.loadingText}>Rezepte werden geladen...</Text>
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

  // Leerer Zustand wenn keine Rezepte den Filtern entsprechen
  if (recipes.length === 0) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyText}>Keine Rezepte gefunden</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Swiper füllt den vollen Container – Position der Karten bleibt korrekt */}
      <Swiper
        key={swiperKey}
        cards={recipes}
        renderCard={(recipe: Recipe) => (
          // TouchableOpacity macht die Karte antippbar – öffnet Detail Screen
          <TouchableOpacity
            style={styles.card}
            onPress={() => navigation.navigate('RecipeDetail', { recipeId: recipe.id })}
            activeOpacity={0.95} // Minimaler Opacity Effekt beim Tippen
          >
            {recipe.image_url ? (
              <Image source={{ uri: recipe.image_url }} style={styles.cardImage} />
            ) : (
              <View style={styles.imagePlaceholder}>
                <Text style={styles.emoji}>🍽️</Text>
              </View>
            )}
            <View style={styles.cardContent}>
              <Text style={styles.title}>{recipe.title}</Text>
              <View style={styles.tags}>
                {/* Zubereitungszeit immer anzeigen */}
                <View style={styles.tag}>
                  <Text style={styles.tagText}>⏱ {recipe.prep_time} Min</Text>
                </View>
                {/* Vegan Badge */}
                {recipe.vegan && (
                  <View style={[styles.tag, styles.tagGreen]}>
                    <Text style={styles.tagText}>🌱 Vegan</Text>
                  </View>
                )}
                {/* Vegetarisch Badge – nur wenn vegetarisch aber nicht vegan */}
                {recipe.vegetarian && !recipe.vegan && (
                  <View style={[styles.tag, styles.tagGreen]}>
                    <Text style={styles.tagText}>🥗 Vegetarisch</Text>
                  </View>
                )}
              </View>
            </View>
          </TouchableOpacity>
        )}
        // Hinweis: Richtungen sind vertauscht wegen react-native-deck-swiper Bug
        // onSwipedRight = User hat nach rechts geswiped = gemocht = 'left' in DB
        // onSwipedLeft = User hat nach links geswiped = nicht gemocht = 'right' in DB
        onSwipedRight={(index) => handleSwipe(recipes[index].id, 'left')}
        onSwipedLeft={(index) => handleSwipe(recipes[index].id, 'right')}
        // Alle Karten geswiped – swiperKey erhöhen löst useEffect aus der reload aufruft
        onSwipedAll={() => {
          setSwiperKey(prev => prev + 1);
        }}
        backgroundColor='transparent'
        stackSize={3}  // 3 Karten gleichzeitig im Stack anzeigen
        cardIndex={0}
        // Overlay Labels die beim Swipen erscheinen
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

      {/* Dialog zum Ausblenden nach 3x Dislike – gesteuert durch showHidePrompt State */}
      <Modal visible={showHidePrompt} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Rezept ausblenden?</Text>
            <Text style={styles.modalText}>
              Du hast dieses Rezept mehrmals abgelehnt. Möchtest du es dauerhaft ausblenden?
            </Text>
            {/* Ja – ruft hideRecipe auf der den Context und die DB aktualisiert */}
            <TouchableOpacity style={styles.modalButton} onPress={hideRecipe}>
              <Text style={styles.modalButtonText}>Ja, ausblenden</Text>
            </TouchableOpacity>
            {/* Nein – schließt Dialog ohne Aktion */}
            <TouchableOpacity style={styles.modalButtonSecondary} onPress={dismissPrompt}>
              <Text style={styles.modalButtonSecondaryText}>Nein, behalten</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Header nach Swiper und Modal im JSX → liegt automatisch darüber im Render-Stack */}
      <View style={styles.headerRow}>
        <Text style={styles.header}>Was kochst du heute?</Text>
        <TouchableOpacity
          style={[styles.toggleButton, hideFavorites && styles.toggleButtonActive]}
          onPress={() => setHideFavorites(prev => !prev)}
        >
          <Text style={[styles.toggleButtonText, hideFavorites && styles.toggleButtonTextActive]}>
            {hideFavorites ? '★' : '☆'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  cardImage: {
    flex: 1,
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
  headerRow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingTop: 60,
    paddingBottom: 10,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 10, // Android: über den Swiper-Karten (elevation: 5)
  },
  header: {
    fontSize: 22,
    fontWeight: '500',
    color: '#333',
    flex: 1,
    textAlign: 'center',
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
    height: height * 0.65, // 65% der Bildschirmhöhe
    borderRadius: 20,
    backgroundColor: 'white',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5, // Android Schatten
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
    borderRadius: 20, // Pill Form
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
    backgroundColor: 'rgba(0,0,0,0.5)', // Halbtransparenter Hintergrund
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
  toggleButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#ccc',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleButtonActive: {
    backgroundColor: '#333',
    borderColor: '#333',
  },
  toggleButtonText: {
    fontSize: 16,
    color: '#aaa',
  },
  toggleButtonTextActive: {
    color: 'white',
  },
});