import { useState, useMemo } from 'react';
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

  const renderItem = ({ item, index }: { item: RankedRecipe; index: number }) => {
    const rank = index + 1;
    const medalColor = rank === 1 ? '#FFD700' : rank === 2 ? '#C0C0C0' : rank === 3 ? '#CD7F32' : '#ccc';

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('RecipeDetail', { recipeId: item.id })}
        activeOpacity={0.7}
      >
        {/* Rang-Badge */}
        <View style={[styles.rankBadge, { backgroundColor: medalColor }]}>
          <Text style={styles.rankText}>{rank}</Text>
        </View>

        <View style={styles.cardContent}>
          <View style={styles.cardHeader}>
            <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
            <View style={[styles.scorePill, item.score > 0 ? styles.scorePillActive : styles.scorePillEmpty]}>
              <Text style={styles.scoreText}>{scoreLabel(item.score)}</Text>
            </View>
          </View>

          <View style={styles.meta}>
            <Text style={styles.metaText}>⏱ {item.prep_time} Min</Text>
            {item.rating_count > 0 && (
              <Text style={styles.metaText}>{stars(item.avg_rating)} ({item.rating_count})</Text>
            )}
            {item.like_rate > 0 && (
              <Text style={styles.metaText}>❤ {Math.round(item.like_rate * 100)}%</Text>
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
    <View style={styles.container}>
      <Text style={styles.header}>Ranking</Text>

      {/* Kategorie-Filter */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {CATEGORIES.map(c => (
          <TouchableOpacity
            key={c.key}
            style={[styles.filterChip, category === c.key && styles.filterChipActive]}
            onPress={() => setCategory(c.key)}
          >
            <Text style={[styles.filterText, category === c.key && styles.filterTextActive]}>
              {c.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {filtered.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>Keine Rezepte in dieser Kategorie</Text>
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
    backgroundColor: '#e8e8e8',
  },
  filterChipActive: {
    backgroundColor: '#333',
  },
  filterText: {
    fontSize: 13,
    color: '#555',
  },
  filterTextActive: {
    color: '#fff',
    fontWeight: '500',
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  card: {
    backgroundColor: '#fff',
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
    fontSize: 16,
    fontWeight: '700',
    color: '#444',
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
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  scorePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  scorePillActive: {
    backgroundColor: '#e8f5e9',
  },
  scorePillEmpty: {
    backgroundColor: '#f0f0f0',
  },
  scoreText: {
    fontSize: 12,
    color: '#555',
    fontWeight: '500',
  },
  meta: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 6,
  },
  metaText: {
    fontSize: 12,
    color: '#777',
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
    fontSize: 11,
    color: '#555',
  },
  errorText: {
    fontSize: 16,
    color: '#e24b4a',
  },
  emptyText: {
    fontSize: 16,
    color: '#888',
  },
});
