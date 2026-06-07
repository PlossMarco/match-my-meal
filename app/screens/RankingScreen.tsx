import { useState, useMemo } from 'react';
import { LogoWatermark } from '../components/LogoWatermark';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useRanking, RankedRecipe } from '../hooks/useRanking';
import { useTheme } from '../lib/SettingsContext';
import { fonts } from '../lib/theme';

type Category = 'alle' | 'vegan' | 'vegetarisch' | 'glutenfrei' | 'newcomer'
  | 'high_protein' | 'high_fiber' | 'anti_inflammatory';

const CATEGORIES: { key: Category; label: string }[] = [
  { key: 'alle',             label: 'Alle' },
  { key: 'vegan',            label: '🌱 Vegan' },
  { key: 'vegetarisch',      label: '🥗 Vegetarisch' },
  { key: 'glutenfrei',       label: '🌾 Glutenfrei' },
  { key: 'high_protein',     label: '💪 Eiweißreich' },
  { key: 'high_fiber',       label: '🫘 Ballaststoffreich' },
  { key: 'anti_inflammatory',label: '🫚 Antientzündlich' },
  { key: 'newcomer',         label: '✨ Newcomer' },
];

const THREE_MONTHS_MS = 90 * 24 * 60 * 60 * 1000;

const scoreLabel = (score: number) => `${Math.round(score * 100)} Pkt`;

const stars = (avg: number) => {
  if (avg === 0) return null;
  return `★ ${avg.toFixed(1)}`;
};

export const RankingScreen = () => {
  const { ranked, loading, error } = useRanking();
  const [category, setCategory] = useState<Category>('alle');
  const navigation = useNavigation<any>();
  const theme = useTheme();

  const filtered = useMemo(() => {
    const now = Date.now();
    return ranked.filter(r => {
      if (category === 'vegan') return r.vegan;
      if (category === 'vegetarisch') return r.vegetarian;
      if (category === 'glutenfrei') return r.gluten_free;
      if (category === 'high_protein') return r.high_protein;
      if (category === 'high_fiber') return r.high_fiber;
      if (category === 'anti_inflammatory') return r.anti_inflammatory;
      if (category === 'newcomer') return now - new Date(r.created_at).getTime() <= THREE_MONTHS_MS;
      return true;
    });
  }, [ranked, category]);

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.text} />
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

  const renderItem = ({ item, index }: { item: RankedRecipe; index: number }) => {
    const rank = index + 1;
    const medalColor = rank === 1 ? '#FFD700' : rank === 2 ? '#C0C0C0' : rank === 3 ? '#CD7F32' : theme.border;

    return (
      <TouchableOpacity
        style={[styles.card, { backgroundColor: theme.card }]}
        onPress={() => navigation.navigate('RecipeDetail', { recipeId: item.id })}
        activeOpacity={0.7}
      >
        <View style={[styles.rankBadge, { backgroundColor: medalColor }]}>
          <Text style={[styles.rankText, { color: theme.text }]}>{rank}</Text>
        </View>

        <View style={styles.cardContent}>
          <View style={styles.cardHeader}>
            <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>{item.title}</Text>
            <View style={[styles.scorePill, item.score > 0 ? styles.scorePillActive : { backgroundColor: theme.border }]}>
              <Text style={[styles.scoreText, { color: theme.subtext }]}>{scoreLabel(item.score)}</Text>
            </View>
          </View>

          <View style={styles.meta}>
            <Text style={[styles.metaText, { color: theme.subtext }]}>⏱ {item.prep_time} Min</Text>
            {item.rating_count > 0 && (
              <Text style={[styles.metaText, { color: theme.subtext }]}>{stars(item.avg_rating)} ({item.rating_count})</Text>
            )}
            {item.like_rate > 0 && (
              <Text style={[styles.metaText, { color: theme.subtext }]}>❤ {Math.round(item.like_rate * 100)}%</Text>
            )}
          </View>

          <View style={styles.tags}>
            {item.vegan && <View style={styles.tagGreen}><Text style={styles.tagText}>Vegan</Text></View>}
            {item.vegetarian && !item.vegan && <View style={styles.tagGreen}><Text style={styles.tagText}>Vegetarisch</Text></View>}
            {item.gluten_free && <View style={styles.tagYellow}><Text style={styles.tagText}>Glutenfrei</Text></View>}
            {Date.now() - new Date(item.created_at).getTime() <= THREE_MONTHS_MS && (
              <View style={styles.tagBlue}><Text style={styles.tagText}>Newcomer</Text></View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <LogoWatermark />
      <Text style={[styles.header, { color: theme.text }]}>Ranking</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {CATEGORIES.map(c => (
          <TouchableOpacity
            key={c.key}
            style={[
              styles.filterChip,
              { backgroundColor: theme.card },
              category === c.key && { backgroundColor: theme.text },
            ]}
            onPress={() => setCategory(c.key)}
          >
            <Text style={[
              styles.filterText,
              { color: theme.subtext },
              category === c.key && { color: theme.bg, fontWeight: '500' },
            ]}>
              {c.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {filtered.length === 0 ? (
        <View style={styles.centered}>
          <Text style={[styles.emptyText, { color: theme.subtext }]}>Keine Rezepte in dieser Kategorie</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, overflow: 'hidden' },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  header: {
    fontFamily: fonts.display,
    fontSize: 22,
    textAlign: 'center',
    marginTop: 60,
    marginBottom: 12,
  },
  filterRow: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
  filterText: {
    fontFamily: fonts.body,
    fontSize: 13,
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  card: {
    borderRadius: 12,
    marginBottom: 10,
    flexDirection: 'row',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    overflow: 'hidden',
  },
  rankBadge: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: {
    fontFamily: fonts.label,
    fontSize: 16,
  },
  cardContent: {
    flex: 1,
    padding: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  title: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: 16,
  },
  scorePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  scorePillActive: {
    backgroundColor: '#e8f5e9',
  },
  scoreText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
  },
  meta: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 6,
  },
  metaText: {
    fontFamily: fonts.body,
    fontSize: 12,
  },
  tags: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  tagGreen: {
    backgroundColor: '#e8f5e9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  tagYellow: {
    backgroundColor: '#fff8e1',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  tagBlue: {
    backgroundColor: '#e3f2fd',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  tagText: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: '#555',
  },
  errorText: {
    fontFamily: fonts.body,
    fontSize: 16,
    color: '#e24b4a',
  },
  emptyText: {
    fontFamily: fonts.body,
    fontSize: 16,
  },
});
