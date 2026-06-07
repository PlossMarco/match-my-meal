import {
  View, Text, StyleSheet, Dimensions, ActivityIndicator,
  TouchableOpacity, Image, Alert, Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePreferencesContext } from '../lib/PreferencesContext';
import Swiper from 'react-native-deck-swiper';
import { useGroupRecipes } from '../hooks/useGroupRecipes';
import { Recipe } from '../types';
import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useTheme } from '../lib/SettingsContext';
import { fonts } from '../lib/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';

const { height: WINDOW_HEIGHT } = Dimensions.get('window');
const CARD_HEIGHT = WINDOW_HEIGHT * 0.6;

export const GroupSwipeScreen = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { groupId, groupName } = useRoute<any>().params as { groupId: string; groupName: string };

  const { favoriteRecipeIds } = usePreferencesContext();
  const [excludeFavorites, setExcludeFavorites] = useState(true);
  const excludedIds = excludeFavorites ? (favoriteRecipeIds ?? []) : [];

  const toastOpacity = useRef(new Animated.Value(0)).current;
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [toastText, setToastText] = useState('');

  const [prefsBanner, setPrefsBanner] = useState(false);
  const bannerOpacity = useRef(new Animated.Value(0)).current;

  const dismissBanner = useCallback(() => {
    Animated.timing(bannerOpacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
      setPrefsBanner(false);
    });
  }, [bannerOpacity]);

  useEffect(() => {
    const checkPrefsUpdate = async () => {
      const { data } = await supabase
        .from('group_preferences')
        .select('updated_at')
        .eq('group_id', groupId)
        .single();
      if (!data?.updated_at) return;
      const key = `@group_prefs_seen_${groupId}`;
      const seen = await AsyncStorage.getItem(key);
      if (!seen || new Date(data.updated_at) > new Date(seen)) {
        await AsyncStorage.setItem(key, data.updated_at);
        setPrefsBanner(true);
        Animated.timing(bannerOpacity, { toValue: 1, duration: 250, useNativeDriver: true }).start();
        setTimeout(() => dismissBanner(), 5000);
      }
    };
    checkPrefsUpdate();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId]);

  const showToast = useCallback((text: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToastText(text);
    Animated.sequence([
      Animated.timing(toastOpacity, { toValue: 1, duration: 150, useNativeDriver: true }),
      Animated.delay(1800),
      Animated.timing(toastOpacity, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start();
  }, [toastOpacity]);

  const toggleExcludeFavorites = useCallback(() => {
    setExcludeFavorites(v => {
      const next = !v;
      showToast(next ? 'Favoriten ausgeblendet' : 'Favoriten eingeblendet');
      return next;
    });
  }, [showToast]);

  const { recipes, loading, error, reload } = useGroupRecipes(groupId, excludedIds);

  const [swiperKey, setSwiperKey] = useState(0);
  const [cardStartIndex, setCardStartIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [swiperAreaHeight, setSwiperAreaHeight] = useState(0);
  const currentIndexRef = useRef(0);

  const cardMargin = swiperAreaHeight > 0
    ? Math.max(0, Math.floor((swiperAreaHeight - CARD_HEIGHT) / 2))
    : 20;

  useEffect(() => {
    setCardStartIndex(0);
    currentIndexRef.current = 0;
    setDone(false);
  }, [recipes]);

  const recordSwipe = useCallback(async (recipeId: string, liked: boolean) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    await supabase.from('group_swipes').upsert(
      { group_id: groupId, user_id: session.user.id, recipe_id: recipeId, liked },
      { onConflict: 'group_id,user_id,recipe_id' },
    );
  }, [groupId]);

  const resetSwipes = useCallback(() => {
    Alert.alert(
      'Swipes zurücksetzen?',
      'Deine bisherigen Swipes in dieser Gruppe werden gelöscht. Du kannst alle Rezepte erneut swipen.',
      [
        { text: 'Abbrechen', style: 'cancel' },
        {
          text: 'Zurücksetzen',
          style: 'destructive',
          onPress: async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) return;
            await supabase
              .from('group_swipes')
              .delete()
              .eq('group_id', groupId)
              .eq('user_id', session.user.id);
            reload();
          },
        },
      ],
    );
  }, [groupId, reload]);

  const advance = useCallback((idx: number, liked: boolean) => {
    if (!recipes[idx]) return;
    recordSwipe(recipes[idx].id, liked);
    const next = idx + 1;
    currentIndexRef.current = next;
    if (next >= recipes.length) {
      setDone(true);
    } else {
      setCardStartIndex(next);
      setSwiperKey(prev => prev + 1);
    }
  }, [recipes, recordSwipe]);

  const pressDislike = () => advance(currentIndexRef.current, false);
  const pressLike    = () => advance(currentIndexRef.current, true);

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg, paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={theme.text} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg, paddingTop: insets.top }]}>
        <Text style={{ color: '#e24b4a' }}>{error}</Text>
      </View>
    );
  }

  if (done || recipes.length === 0) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg, paddingTop: insets.top }]}>
        <Text style={styles.doneEmoji}>✓</Text>
        <Text style={[styles.doneTitle, { color: theme.text }]}>Du bist fertig!</Text>
        <Text style={[styles.doneSub, { color: theme.subtext }]}>
          Warte bis alle Mitglieder geswipt haben,{'\n'}dann kannst du die Matches sehen.
        </Text>
        <TouchableOpacity
          style={[styles.doneBtn, { backgroundColor: theme.accent }]}
          onPress={() => navigation.goBack()}
        >
          <Text style={[styles.doneBtnText, { color: theme.bg }]}>Zur Gruppe</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.doneBtnSecondary} onPress={resetSwipes}>
          <Text style={[styles.doneBtnSecondaryText, { color: theme.subtext }]}>Nochmal swipen</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.headerRow, { paddingTop: insets.top + 4, borderBottomColor: theme.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={[styles.backText, { color: theme.text }]}>‹</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
          {groupName}
        </Text>
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={toggleExcludeFavorites} style={styles.headerIconBtn}>
            <Ionicons
              name={excludeFavorites ? 'heart-dislike' : 'heart-outline'}
              size={22}
              color={excludeFavorites ? '#e24b4a' : theme.subtext}
            />
          </TouchableOpacity>
          <TouchableOpacity onPress={resetSwipes} style={styles.headerIconBtn}>
            <Ionicons name="refresh-outline" size={22} color={theme.subtext} />
          </TouchableOpacity>
        </View>
      </View>

      {prefsBanner && (
        <Animated.View style={[styles.prefsBanner, { opacity: bannerOpacity, backgroundColor: theme.accent + 'dd' }]}>
          <Text style={styles.prefsBannerText}>⚙️ Gruppenleiter hat die Einstellungen geändert</Text>
          <TouchableOpacity onPress={dismissBanner} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={styles.prefsBannerClose}>✕</Text>
          </TouchableOpacity>
        </Animated.View>
      )}

      <View
        style={{ flex: 1, overflow: 'hidden' }}
        onLayout={e => setSwiperAreaHeight(e.nativeEvent.layout.height)}
      >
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
                    <Text style={styles.placeholderEmoji}>🍽️</Text>
                  </View>
                )}
                <View style={styles.cardContent}>
                  <Text style={styles.cardTitle}>{recipe.title}</Text>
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
            );
          }}
          onSwipedRight={(index) => {
            if (!recipes[index]) return;
            currentIndexRef.current = index + 1;
            recordSwipe(recipes[index].id, true);
          }}
          onSwipedLeft={(index) => {
            if (!recipes[index]) return;
            currentIndexRef.current = index + 1;
            recordSwipe(recipes[index].id, false);
          }}
          onSwipedAll={() => { reload(); setDone(true); }}
          backgroundColor="transparent"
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
      </View>

      <View style={[styles.actionRow, { paddingBottom: 12 + insets.bottom }]}>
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

      <Animated.View style={[styles.toast, { opacity: toastOpacity }]} pointerEvents="none">
        <Text style={styles.toastText}>{toastText}</Text>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 8,
    borderBottomWidth: 0.5,
  },
  backBtn: { width: 40, alignItems: 'flex-start' },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  headerIconBtn: { padding: 8 },
  backText: { fontSize: 32, lineHeight: 36 },
  headerTitle: { fontFamily: fonts.display, flex: 1, fontSize: 18, textAlign: 'center' },
  card: {
    height: CARD_HEIGHT,
    borderRadius: 20,
    backgroundColor: 'white',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
    overflow: 'hidden',
  },
  cardImage: { flex: 1, width: '100%' },
  imagePlaceholder: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderEmoji: { fontSize: 80 },
  cardContent: { padding: 20 },
  cardTitle: { fontFamily: fonts.display, fontSize: 22, color: '#333', marginBottom: 12 },
  tags: { flexDirection: 'row', gap: 8 },
  tag: { backgroundColor: '#f0f0f0', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  tagGreen: { backgroundColor: '#e8f5e9' },
  tagBlue: { backgroundColor: '#e3f2fd' },
  tagText: { fontFamily: fonts.body, fontSize: 13, color: '#555' },
  warnings: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  warning: {
    backgroundColor: '#fff3e0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#ffcc80',
  },
  warningText: { fontFamily: fonts.body, fontSize: 11, color: '#e65100' },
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
  dislikeBtn: { borderColor: '#e24b4a' },
  likeBtn: { borderColor: '#4caf50' },
  dislikeBtnText: { fontSize: 24, color: '#e24b4a' },
  likeBtnText: { fontSize: 24, color: '#4caf50' },
  doneEmoji: { fontSize: 72, marginBottom: 16 },
  doneTitle: { fontFamily: fonts.display, fontSize: 26, marginBottom: 10 },
  doneSub: { fontFamily: fonts.body, fontSize: 16, textAlign: 'center', lineHeight: 24, marginBottom: 32 },
  doneBtn: { paddingVertical: 14, paddingHorizontal: 32, borderRadius: 10 },
  doneBtnText: { fontFamily: fonts.label, fontSize: 16 },
  doneBtnSecondary: { marginTop: 16, padding: 12, alignItems: 'center' },
  doneBtnSecondaryText: { fontFamily: fonts.body, fontSize: 15 },
  toast: {
    position: 'absolute',
    bottom: 100,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.72)',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 20,
  },
  toastText: { fontFamily: fonts.body, fontSize: 14, color: '#fff' },
  prefsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  prefsBannerText: { fontFamily: fonts.body, fontSize: 14, color: '#fff', flex: 1 },
  prefsBannerClose: { fontFamily: fonts.body, fontSize: 16, color: '#fff', marginLeft: 12 },
});
