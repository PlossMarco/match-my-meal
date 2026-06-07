import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useHiddenRecipes } from '../hooks/useHiddenRecipes';
import { usePreferencesContext } from '../lib/PreferencesContext';
import { useTheme } from '../lib/SettingsContext';
import { fonts } from '../lib/theme';
import { Recipe } from '../types';

export const HiddenRecipesScreen = () => {
  const navigation = useNavigation();
  const { hiddenRecipes, loading } = useHiddenRecipes();
  const { unhideRecipe } = usePreferencesContext();
  const theme = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={[styles.back, { color: theme.text }]}>←</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.text }]}>Ausgeblendete Rezepte</Text>
        <View style={{ width: 32 }} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.subtext} />
        </View>
      ) : hiddenRecipes.length === 0 ? (
        <View style={styles.centered}>
          <Text style={[styles.emptyText, { color: theme.subtext }]}>Keine ausgeblendeten Rezepte</Text>
        </View>
      ) : (
        <FlatList
          data={hiddenRecipes}
          keyExtractor={(item: Recipe) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={[styles.row, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
              <Text style={[styles.recipeTitle, { color: theme.text }]}>{item.title}</Text>
              <TouchableOpacity onPress={() => unhideRecipe(item.id)}>
                <Text style={[styles.unhide, { color: theme.accent }]}>Einblenden</Text>
              </TouchableOpacity>
            </View>
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 60,
    paddingBottom: 16,
    borderBottomWidth: 0.5,
  },
  back: { fontSize: 24, width: 32 },
  title: { fontFamily: fonts.bodyMedium, fontSize: 17 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontFamily: fonts.body, fontSize: 15 },
  list: { paddingTop: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    marginHorizontal: 16,
    borderRadius: 0,
  },
  recipeTitle: { fontFamily: fonts.body, fontSize: 16, flex: 1 },
  unhide: { fontFamily: fonts.bodyMedium, fontSize: 14 },
});
