import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useEffect, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { supabase } from '../lib/supabase';
import { useTheme } from '../lib/SettingsContext';
import { usePantry } from '../hooks/usePantry';
import { fonts } from '../lib/theme';
import { RecipeStep, Ingredient } from '../types';

// step -1 = Zutatenübersicht, 0..n-1 = Kochschritte, n = Abschluss
export const CookingScreen = ({ route }: any) => {
  const { recipeId, recipeTitle } = route.params;
  const navigation = useNavigation();
  const theme = useTheme();
  const pantry = usePantry();

  const [steps, setSteps] = useState<RecipeStep[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(-1); // -1 = Zutatenübersicht

  useEffect(() => {
    const load = async () => {
      const [{ data: stepsData }, { data: ingredientsData }] = await Promise.all([
        supabase.from('recipe_steps').select('*').eq('recipe_id', recipeId).order('step_number'),
        supabase.from('ingredients').select('*').eq('recipe_id', recipeId).order('sort_order'),
      ]);
      setSteps(stepsData ?? []);
      setIngredients(ingredientsData ?? []);
      setLoading(false);
    };
    load();
  }, [recipeId]);

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.text} />
      </View>
    );
  }

  const totalSteps = steps.length;
  const isDone = currentIndex >= totalSteps;
  const isIngredientSlide = currentIndex === -1;
  const currentStep = !isIngredientSlide && !isDone ? steps[currentIndex] : null;

  const goNext = () => setCurrentIndex(i => i + 1);
  const goPrev = () => setCurrentIndex(i => i - 1);

  const finishCooking = () => {
    Alert.alert(
      'Zutaten aus dem Lager entfernen?',
      'Möchtest du die verbrauchten Zutaten automatisch aus deinem Lager abziehen?',
      [
        { text: 'Nein', style: 'cancel', onPress: () => navigation.goBack() },
        { text: 'Ja', onPress: async () => { await pantry.deductIngredients(ingredients); navigation.goBack(); } },
      ]
    );
  };

  // Abschluss-Screen
  if (isDone) {
    return (
      <SafeAreaView style={[styles.fullscreen, { backgroundColor: theme.bg }]}>
        <View style={styles.doneContainer}>
          <Text style={styles.doneEmoji}>🍽️</Text>
          <Text style={[styles.doneTitle, { color: theme.text }]}>Guten Appetit!</Text>
          <Text style={[styles.doneSubtitle, { color: theme.subtext }]}>{recipeTitle} ist fertig.</Text>
          <TouchableOpacity
            style={[styles.doneButton, { backgroundColor: theme.accent }]}
            onPress={finishCooking}
          >
            <Text style={[styles.doneButtonText, { color: theme.bg }]}>Fertig</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.fullscreen, { backgroundColor: theme.bg }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Text style={[styles.closeBtn, { color: theme.text }]}>✕</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>{recipeTitle}</Text>
        <Text style={[styles.stepCounter, { color: theme.subtext }]}>
          {isIngredientSlide ? `0 / ${totalSteps}` : `${currentIndex + 1} / ${totalSteps}`}
        </Text>
      </View>

      {/* Fortschrittsbalken */}
      <View style={[styles.progressTrack, { backgroundColor: theme.border }]}>
        <View
          style={[
            styles.progressFill,
            { backgroundColor: theme.accent, width: `${isIngredientSlide ? 0 : ((currentIndex + 1) / totalSteps) * 100}%` },
          ]}
        />
      </View>

      {/* Inhalt */}
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {isIngredientSlide ? (
          <>
            <Text style={[styles.slideLabel, { color: theme.subtext }]}>Zutaten</Text>
            <Text style={[styles.slideTitle, { color: theme.text }]}>Was du brauchst</Text>
            {ingredients.length === 0 ? (
              <Text style={[styles.emptyHint, { color: theme.subtext }]}>Keine Zutaten eingetragen.</Text>
            ) : (
              ingredients.map((ing) => (
                <View key={ing.id} style={[styles.ingredientRow, { borderBottomColor: theme.border }]}>
                  <Text style={[styles.ingredientName, { color: theme.text }]}>{ing.name}</Text>
                  {(ing.amount || ing.unit) ? (
                    <Text style={[styles.ingredientAmount, { color: theme.subtext }]}>
                      {ing.amount ? `${ing.amount} ` : ''}{ing.unit ?? ''}
                    </Text>
                  ) : null}
                </View>
              ))
            )}
          </>
        ) : (
          <>
            <Text style={[styles.slideLabel, { color: theme.subtext }]}>Schritt {currentIndex + 1}</Text>
            <Text style={[styles.instruction, { color: theme.text }]}>{currentStep!.instruction}</Text>
          </>
        )}
      </ScrollView>

      {/* Navigation */}
      <View style={[styles.navRow, { borderTopColor: theme.border }]}>
        <TouchableOpacity
          style={[styles.navBtn, { borderColor: theme.border, opacity: currentIndex === -1 ? 0.3 : 1 }]}
          onPress={goPrev}
          disabled={currentIndex === -1}
        >
          <Text style={[styles.navBtnText, { color: theme.text }]}>← Zurück</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.navBtnPrimary, { backgroundColor: theme.accent }]}
          onPress={goNext}
        >
          <Text style={[styles.navBtnPrimaryText, { color: theme.bg }]}>
            {isIngredientSlide ? 'Los geht\'s →' : currentIndex === totalSteps - 1 ? 'Fertig →' : 'Weiter →'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  fullscreen: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 0.5,
  },
  closeBtn: { fontSize: 18, width: 32 },
  headerTitle: { fontFamily: fonts.bodyMedium, fontSize: 16, flex: 1, textAlign: 'center', marginHorizontal: 8 },
  stepCounter: { fontFamily: fonts.body, fontSize: 14, width: 48, textAlign: 'right' },
  progressTrack: { height: 3 },
  progressFill: { height: 3 },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 32, paddingBottom: 24 },
  slideLabel: { fontFamily: fonts.label, fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 10 },
  slideTitle: { fontFamily: fonts.display, fontSize: 26, marginBottom: 24 },
  emptyHint: { fontFamily: fonts.body, fontSize: 15 },
  ingredientRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 13,
    borderBottomWidth: 0.5,
  },
  ingredientName: { fontFamily: fonts.body, fontSize: 16, flex: 1 },
  ingredientAmount: { fontFamily: fonts.body, fontSize: 15, marginLeft: 12 },
  instruction: { fontFamily: fonts.body, fontSize: 20, lineHeight: 32 },
  navRow: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 0.5,
  },
  navBtn: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  navBtnText: { fontFamily: fonts.bodyMedium, fontSize: 16 },
  navBtnPrimary: {
    flex: 2,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  navBtnPrimaryText: { fontFamily: fonts.label, fontSize: 16 },
  doneContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  doneEmoji: { fontSize: 64, marginBottom: 24 },
  doneTitle: { fontFamily: fonts.display, fontSize: 30, marginBottom: 8 },
  doneSubtitle: { fontFamily: fonts.body, fontSize: 16, textAlign: 'center', marginBottom: 40 },
  doneButton: { paddingHorizontal: 40, paddingVertical: 14, borderRadius: 14 },
  doneButtonText: { fontFamily: fonts.label, fontSize: 17 },
});
