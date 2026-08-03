import { View, Text, StyleSheet, Dimensions, ActivityIndicator, Modal, TouchableOpacity, Image, Animated } from 'react-native';

const LOGO = require('../../assets/logo.png');
import AsyncStorage from '@react-native-async-storage/async-storage';
import Swiper from 'react-native-deck-swiper';
import { useRecipes } from '../hooks/useRecipes';
import { Recipe } from '../types';
import { useSwipe } from '../hooks/useSwipe';
import { useState, useEffect, useRef, useCallback } from 'react';
import { usePreferencesContext } from '../lib/PreferencesContext';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useTheme, useSettings } from '../lib/SettingsContext';
import { usePurchases } from '../hooks/usePurchases';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts } from '../lib/theme';

const { height: WINDOW_HEIGHT } = Dimensions.get('window');
const CARD_HEIGHT = WINDOW_HEIGHT * 0.6;

export const SwipeScreen = () => {
  const theme = useTheme();
  const { settings } = useSettings();
  const insets = useSafeAreaInsets();
  const [swiperAreaHeight, setSwiperAreaHeight] = useState(0);
  const cardMargin = swiperAreaHeight > 0
    ? Math.max(0, Math.floor((swiperAreaHeight - CARD_HEIGHT) / 2))
    : 20;

  const {
    preferences,
    hiddenRecipeIds,
    favoriteRecipeIds,
    hideRecipe: hideRecipeInContext,
    addFavoriteRecipeId,
  } = usePreferencesContext();

  const excludedIds = [...(hiddenRecipeIds ?? []), ...(favoriteRecipeIds ?? [])];
  const { recipes, loading, error, reload, loadMore, loadNewer, hasMore, generation } = useRecipes(
    preferences,
    excludedIds,
    'best',
    true, // enableInfiniteScroll
  );
  const { handleSwipe, showHidePrompt, hideRecipe, dismissPrompt } = useSwipe(
    hideRecipeInContext,
    addFavoriteRecipeId,
  );

  const navigation = useNavigation<any>();
  const { isPro } = usePurchases();
  const favCount = favoriteRecipeIds?.length ?? 0;
  const checkFavoriteLimit = () => {
    if (!isPro && favCount >= 20) {
      navigation.navigate('Paywall');
      return false;
    }
    return true;
  };

  const [showTutorial, setShowTutorial] = useState(false);
  const tutorialOpacity = useRef(new Animated.Value(0)).current;
  const fingerX = useRef(new Animated.Value(0)).current;
  const rightLabelOpacity = useRef(new Animated.Value(0)).current;
  const leftLabelOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    AsyncStorage.getItem('@swipe_tutorial_seen').then(seen => {
      if (!seen) setShowTutorial(true);
    });
  }, []);

  useEffect(() => {
    if (!showTutorial) return;
    const anim = Animated.sequence([
      Animated.timing(tutorialOpacity, { toValue: 1, duration: 350, useNativeDriver: true }),
      Animated.delay(500),
      Animated.parallel([
        Animated.timing(fingerX, { toValue: 90, duration: 650, useNativeDriver: true }),
        Animated.timing(rightLabelOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
      ]),
      Animated.delay(400),
      Animated.parallel([
        Animated.timing(fingerX, { toValue: 0, duration: 450, useNativeDriver: true }),
        Animated.timing(rightLabelOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]),
      Animated.delay(400),
      Animated.parallel([
        Animated.timing(fingerX, { toValue: -90, duration: 650, useNativeDriver: true }),
        Animated.timing(leftLabelOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
      ]),
      Animated.delay(400),
      Animated.parallel([
        Animated.timing(fingerX, { toValue: 0, duration: 450, useNativeDriver: true }),
        Animated.timing(leftLabelOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]),
      Animated.delay(300),
      Animated.timing(tutorialOpacity, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]);
    anim.start(() => {
      setShowTutorial(false);
      AsyncStorage.setItem('@swipe_tutorial_seen', '1');
    });
    return () => anim.stop();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showTutorial]);

  const dismissTutorial = useCallback(() => {
    Animated.timing(tutorialOpacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
      setShowTutorial(false);
      AsyncStorage.setItem('@swipe_tutorial_seen', '1');
    });
  }, [tutorialOpacity]);

  // swiperKey: remountet den Swiper (bei Button-Press oder alle Karten geswiped)
  const [swiperKey, setSwiperKey] = useState(0);
  // cardStartIndex: ab welcher Karte der Swiper startet (nach Button-Press)
  const [cardStartIndex, setCardStartIndex] = useState(0);
  // currentIndexRef: aktueller Index der obersten Karte (Ref = kein Re-render nötig)
  const currentIndexRef = useRef(0);

  // Länge als Ref, damit der Fokus-Effekt sie lesen kann ohne davon abzuhängen
  const recipesLengthRef = useRef(0);
  recipesLengthRef.current = recipes.length;

  // Nur bei komplett neuem Stapel zurücksetzen, nicht beim Anhängen
  // (generation zählt ausschließlich bei einem Neuaufbau hoch)
  useEffect(() => {
    setCardStartIndex(0);
    currentIndexRef.current = 0;
  }, [generation]);

  // Beim Zurückkehren zum Tab nur nachladen, wenn der Stapel wirklich durch
  // ist. Vorher wurde hier bedingungslos neu geladen – aus der Detailansicht
  // zurückzukommen erzeugte damit einen frisch gemischten Stapel, und das
  // gerade angesehene Rezept war weg.
  const isFirstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (isFirstFocus.current) {
        isFirstFocus.current = false;
        return;
      }
      // Noch kein Stapel da? Dann läuft der Erstaufbau gerade oder es gibt
      // schlicht nichts. Hier nachzuladen würde den Erstaufbau nur überholen.
      if (recipesLengthRef.current === 0) return;

      if (currentIndexRef.current >= recipesLengthRef.current) {
        // Stapel ist durch – kompletter Neuaufbau ist hier genau richtig
        reload(true);
        setSwiperKey(prev => prev + 1);
      } else {
        // Mitten im Stapel: nur Neuzugänge hinten anhängen. Die aktuelle
        // Karte und die Position bleiben, wo sie sind.
        loadNewer();
      }
    }, [reload, loadNewer]),
  );

  const pressDislike = () => {
    const idx = currentIndexRef.current;
    if (!recipes[idx]) return;
    handleSwipe(recipes[idx].id, 'right');
    const next = idx + 1;
    currentIndexRef.current = next;
    if (next >= recipes.length) {
      setCardStartIndex(0);
      currentIndexRef.current = 0;
      setSwiperKey(prev => prev + 1);
      reload(true);
    } else {
      setCardStartIndex(next);
      setSwiperKey(prev => prev + 1);
    }
  };

  const pressLike = () => {
    const idx = currentIndexRef.current;
    if (!recipes[idx]) return;
    if (!checkFavoriteLimit()) return;
    handleSwipe(recipes[idx].id, 'left');
    const next = idx + 1;
    currentIndexRef.current = next;
    if (next >= recipes.length) {
      setCardStartIndex(0);
      currentIndexRef.current = 0;
      setSwiperKey(prev => prev + 1);
      reload(true);
    } else {
      setCardStartIndex(next);
      setSwiperKey(prev => prev + 1);
    }
  };

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.text} />
        <Text style={[styles.loadingText, { color: theme.subtext }]}>Rezepte werden geladen...</Text>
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

  if (recipes.length === 0) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <Text style={[styles.emptyText, { color: theme.subtext }]}>Keine Rezepte gefunden</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View
        style={[styles.headerRow, { borderBottomColor: theme.border, paddingTop: insets.top + 4 }]}
        pointerEvents="box-none"
      >
        {settings.darkMode ? (
          <Text style={[styles.header, { color: theme.text }]}>Match My Meal</Text>
        ) : (
          <Image source={LOGO} style={styles.headerLogo} resizeMode="contain" />
        )}
      </View>

      <View style={{ flex: 1, overflow: 'hidden', position: 'relative' }} onLayout={e => setSwiperAreaHeight(e.nativeEvent.layout.height)}>
        <Swiper
          containerStyle={{ position: 'relative', flex: 1 }}
          key={swiperKey}
          cards={recipes}
          cardIndex={cardStartIndex}
          renderCard={(recipe: Recipe) => {
            if (!recipe) return <View style={styles.card} />;
            return (
            <TouchableOpacity
              style={styles.card}
              onPress={() => navigation.navigate('RecipeDetail', { recipeId: recipe.id })}
              activeOpacity={0.95}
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
                  {recipe.can_be_vegan && !recipe.vegan && (
                    <View style={[styles.tag, styles.tagCanVegan]}>
                      <Text style={styles.tagText}>🌱 Kann vegan</Text>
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
            );
          }}
          // Hinweis: Richtungen sind vertauscht wegen react-native-deck-swiper Bug
          // onSwipedRight = nach rechts geswiped = gemocht = 'left' in DB
          // onSwipedLeft = nach links geswiped = nicht gemocht = 'right' in DB
          onSwipedRight={(index) => {
            if (!recipes[index]) return;
            if (!checkFavoriteLimit()) return;
            currentIndexRef.current = index + 1;
            handleSwipe(recipes[index].id, 'left');
            // Lade mehr Rezepte wenn wenig übrig (Infinite Scroll)
            if (hasMore && index >= recipes.length - 10) {
              loadMore();
            }
          }}
          onSwipedLeft={(index) => {
            if (!recipes[index]) return;
            currentIndexRef.current = index + 1;
            handleSwipe(recipes[index].id, 'right');
            // Lade mehr Rezepte wenn wenig übrig (Infinite Scroll)
            if (hasMore && index >= recipes.length - 10) {
              loadMore();
            }
          }}
          onSwipedAll={() => {
            setCardStartIndex(0);
            currentIndexRef.current = 0;
            setSwiperKey(prev => prev + 1);
            reload(true);
          }}
          backgroundColor='transparent'
          cardVerticalMargin={cardMargin}
          stackSize={3}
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

        {showTutorial && (
          <Animated.View style={[StyleSheet.absoluteFill, styles.tutorialOverlay, { opacity: tutorialOpacity }]}>
            <TouchableOpacity style={StyleSheet.absoluteFill} onPress={dismissTutorial} activeOpacity={1}>
              <Animated.View style={[styles.tutorialLabel, styles.tutorialRight, { opacity: rightLabelOpacity }]}>
                <Text style={styles.tutorialLabelText}>♥ Gefällt mir</Text>
              </Animated.View>
              <Animated.View style={[styles.tutorialLabel, styles.tutorialLeft, { opacity: leftLabelOpacity }]}>
                <Text style={styles.tutorialLabelText}>✕ Weiter</Text>
              </Animated.View>
              <Animated.View style={[styles.tutorialFinger, { transform: [{ translateX: fingerX }] }]} />
            </TouchableOpacity>
          </Animated.View>
        )}
      </View>

      <View style={styles.actionRow}>
        <TouchableOpacity
          style={[styles.actionBtn, styles.dislikeBtn]}
          onPress={pressDislike}
          activeOpacity={0.7}
        >
          <Text style={styles.dislikeBtnText}>✕</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, styles.likeBtn]}
          onPress={pressLike}
          activeOpacity={0.7}
        >
          <Text style={styles.likeBtnText}>♥</Text>
        </TouchableOpacity>
      </View>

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
    fontFamily: fonts.display,
    fontSize: 22,
    color: '#333',
    flex: 1,
    textAlign: 'center',
  },
  headerLogo: {
    height: 36,
    width: 180,
    flex: 1,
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
    fontFamily: fonts.display,
    fontSize: 22,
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
  tagBlue: {
    backgroundColor: '#e3f2fd',
  },
  tagCanVegan: {
    backgroundColor: '#f1f8e9',
    borderWidth: 1,
    borderColor: '#c5e1a5',
  },
  tagText: {
    fontFamily: fonts.body,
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
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 48,
    paddingTop: 4,
    paddingBottom: 12,
  },
  actionBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dislikeBtn: {
    borderColor: '#e24b4a',
  },
  likeBtn: {
    borderColor: '#4caf50',
  },
  dislikeBtnText: {
    fontSize: 24,
    color: '#e24b4a',
  },
  likeBtnText: {
    fontSize: 24,
    color: '#4caf50',
  },
  tutorialOverlay: {
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  tutorialFinger: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.9)',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  tutorialLabel: {
    position: 'absolute',
    top: '40%',
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  tutorialRight: { right: 24 },
  tutorialLeft: { left: 24 },
  tutorialLabelText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    color: '#fff',
  },
});
