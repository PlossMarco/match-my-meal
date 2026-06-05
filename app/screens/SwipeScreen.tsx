import { View, Text, StyleSheet, Dimensions, ActivityIndicator, Modal, TouchableOpacity, Image } from 'react-native';
import Swiper from 'react-native-deck-swiper';
import { useRecipes } from '../hooks/useRecipes';
import { Recipe } from '../types';
import { useSwipe } from '../hooks/useSwipe';
import { useState, useEffect, useMemo } from 'react';
import { usePreferencesContext } from '../lib/PreferencesContext';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../lib/SettingsContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';


const { height: WINDOW_HEIGHT } = Dimensions.get('window');

const CARD_HEIGHT = WINDOW_HEIGHT * 0.6;

export const SwipeScreen = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [swiperAreaHeight, setSwiperAreaHeight] = useState(0);
  const cardMargin = swiperAreaHeight > 0
    ? Math.max(0, Math.floor((swiperAreaHeight - CARD_HEIGHT) / 2))
    : 20;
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
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.text} />
        <Text style={[styles.loadingText, { color: theme.subtext }]}>Rezepte werden geladen...</Text>
      </View>
    );
  }

  // Fehlermeldung wenn Laden fehlgeschlagen
  if (error) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  // Leerer Zustand wenn keine Rezepte den Filtern entsprechen
  if (recipes.length === 0) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <Text style={[styles.emptyText, { color: theme.subtext }]}>Keine Rezepte gefunden</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Header in normalem Flow – VOR dem Swiper */}
      <View
        style={[styles.headerRow, { borderBottomColor: theme.border, paddingTop: insets.top + 4 }]}
        pointerEvents="box-none"
      >
        <Text style={[styles.header, { color: theme.text }]}>Was kochst du heute?</Text>
        <TouchableOpacity
          style={[styles.toggleButton, { borderColor: theme.border }, hideFavorites && styles.toggleButtonActive]}
          onPress={() => setHideFavorites(prev => !prev)}
        >
          <Text style={[styles.toggleButtonText, hideFavorites && styles.toggleButtonTextActive]}>
            {hideFavorites ? '★' : '☆'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={{ flex: 1 }} onLayout={e => setSwiperAreaHeight(e.nativeEvent.layout.height)}>
      <Swiper
        containerStyle={{ position: 'relative', flex: 1 }}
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
                {recipe.high_protein && (
                  <View style={[styles.tag, styles.tagBlue]}>
                    <Text style={styles.tagText}>💪 Eiweißreich</Text>
                  </View>
                )}
              </View>
              {(recipe.high_sat_fat || recipe.high_sugar || recipe.high_sodium || recipe.ultra_processed || recipe.high_calorie) && (
                <View style={styles.warnings}>
                  {recipe.high_sat_fat    && <View style={styles.warning}><Text style={styles.warningText}>Viel ges. Fette</Text></View>}
                  {recipe.high_sugar      && <View style={styles.warning}><Text style={styles.warningText}>Viel Zucker</Text></View>}
                  {recipe.high_sodium     && <View style={styles.warning}><Text style={styles.warningText}>Viel Salz</Text></View>}
                  {recipe.ultra_processed && <View style={styles.warning}><Text style={styles.warningText}>Stark verarbeitet</Text></View>}
                  {recipe.high_calorie    && <View style={styles.warning}><Text style={styles.warningText}>Kalorienreich</Text></View>}
                </View>
              )}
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
        cardVerticalMargin={cardMargin}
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
      </View>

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
    paddingBottom: 8,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 0.5,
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
    height: WINDOW_HEIGHT * 0.6,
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
  tagBlue: {
    backgroundColor: '#e3f2fd',
  },
  tagText: {
    fontSize: 13,
    color: '#555',
  },
  warnings: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  warning: {
    backgroundColor: '#fff3e0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#ffcc80',
  },
  warningText: {
    fontSize: 11,
    color: '#e65100',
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