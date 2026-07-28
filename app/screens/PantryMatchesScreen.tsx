import { View, Text, StyleSheet, FlatList, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { usePantry } from '../hooks/usePantry';
import { usePantryMatches, PantryMatch } from '../hooks/usePantryMatches';
import { useTheme } from '../lib/SettingsContext';
import { fonts } from '../lib/theme';

export const PantryMatchesScreen = () => {
  const navigation = useNavigation<any>();
  const theme = useTheme();
  const pantry = usePantry();
  const { matches, loading, error } = usePantryMatches(pantry.items.map(i => i.name));

  const anyLoading = pantry.loading || loading;

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={[styles.navBtn, { color: theme.text }]}>←</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Was kann ich kochen?</Text>
        <View style={{ width: 24 }} />
      </View>

      {anyLoading ? (
        <View style={styles.centered}><ActivityIndicator size="large" color={theme.text} /></View>
      ) : error ? (
        <View style={styles.centered}><Text style={styles.errorText}>{error}</Text></View>
      ) : matches.length === 0 ? (
        <View style={styles.centered}>
          <Text style={[styles.emptyText, { color: theme.text }]}>Keine Treffer</Text>
          <Text style={[styles.emptySubtext, { color: theme.subtext }]}>Keines deiner Rezepte enthält Zutaten aus deinem Lager</Text>
        </View>
      ) : (
        <FlatList
          data={matches}
          keyExtractor={(m: PantryMatch) => m.recipe.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.card, { backgroundColor: theme.card }]}
              onPress={() => navigation.navigate('RecipeDetail', { recipeId: item.recipe.id })}
              activeOpacity={0.7}
            >
              <View style={styles.cardContent}>
                <Text style={[styles.title, { color: theme.text }]}>{item.recipe.title}</Text>
                <Text style={[styles.prepTime, { color: theme.subtext }]}>⏱ {item.recipe.prep_time} Min</Text>
              </View>
              <View style={[styles.badge, { backgroundColor: item.matchedCount === item.totalCount ? theme.accent : theme.bg, borderColor: theme.accent }]}>
                <Text style={[styles.badgeText, { color: item.matchedCount === item.totalCount ? theme.bg : theme.accent }]}>
                  {item.matchedCount}/{item.totalCount}
                </Text>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 60, paddingBottom: 16, borderBottomWidth: 0.5 },
  navBtn: { fontSize: 16, fontWeight: '500' },
  headerTitle: { fontSize: 17, fontWeight: '500' },
  listContent: { padding: 16 },
  card: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderRadius: 12, padding: 16, marginBottom: 12,
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, elevation: 2,
  },
  cardContent: { flex: 1 },
  title: { fontFamily: fonts.display, fontSize: 18, marginBottom: 4 },
  prepTime: { fontFamily: fonts.body, fontSize: 13 },
  badge: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, marginLeft: 12 },
  badgeText: { fontFamily: fonts.label, fontSize: 13 },
  errorText: { fontFamily: fonts.body, fontSize: 16, color: '#e24b4a' },
  emptyText: { fontFamily: fonts.display, fontSize: 18, marginBottom: 8 },
  emptySubtext: { fontFamily: fonts.body, fontSize: 14, textAlign: 'center' },
});
