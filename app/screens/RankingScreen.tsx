import { useState, useMemo, useEffect } from 'react';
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
import { useUserRanking, RankedUser } from '../hooks/useUserRanking';
import { useTheme, useSettings } from '../lib/SettingsContext';
import { supabase } from '../lib/supabase';
import { fonts } from '../lib/theme';

type RankingView = 'rezepte' | 'nutzer';
type UserSort = 'total' | 'avg' | 'best';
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

const USER_SORT_OPTIONS: { key: UserSort; label: string }[] = [
  { key: 'total', label: 'Gesamt' },
  { key: 'avg',   label: 'Schnitt' },
  { key: 'best',  label: 'Einzeln' },
];

export const RankingScreen = () => {
  const { ranked, loading: recipeLoading, error: recipeError } = useRanking();
  const { users, loading: userLoading, error: userError } = useUserRanking();
  const [view, setView] = useState<RankingView>('rezepte');
  const [userSort, setUserSort] = useState<UserSort>('total');
  const [category, setCategory] = useState<Category>('alle');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const navigation = useNavigation<any>();
  const theme = useTheme();
  const { settings } = useSettings();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setCurrentUserId(session?.user?.id ?? null);
    });
  }, []);

  const loading = view === 'rezepte' ? recipeLoading : userLoading;
  const error = view === 'rezepte' ? recipeError : userError;

  const sortedUsers = useMemo(() => {
    const copy = [...users];
    if (userSort === 'total') return copy.sort((a, b) => b.total_score - a.total_score);
    if (userSort === 'avg')   return copy.sort((a, b) => b.avg_score - a.avg_score);
    return copy.sort((a, b) => b.best_score - a.best_score);
  }, [users, userSort]);

  // Eigene Position im Nutzer-Ranking (ändert sich je nach Sort)
  const myUserRank = useMemo(() => {
    if (!currentUserId) return null;
    const idx = sortedUsers.findIndex(u => u.user_id === currentUserId);
    if (idx === -1) return null;
    return { rank: idx + 1, entry: sortedUsers[idx] };
  }, [sortedUsers, currentUserId]);

  // Bestes eigenes Rezept im globalen Rezept-Ranking
  const myRecipeRank = useMemo(() => {
    if (!currentUserId) return null;
    const idx = ranked.findIndex(r => r.created_by === currentUserId);
    if (idx === -1) return null;
    return { rank: idx + 1, entry: ranked[idx] };
  }, [ranked, currentUserId]);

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

  const renderUserItem = ({ item, index }: { item: RankedUser; index: number }) => {
    const rank = index + 1;
    const medalColor = rank === 1 ? '#FFD700' : rank === 2 ? '#C0C0C0' : rank === 3 ? '#CD7F32' : theme.border;
    const mainScore = userSort === 'total' ? item.total_score : userSort === 'avg' ? item.avg_score : item.best_score;
    const subLabel = userSort === 'best' ? item.best_recipe_title : `${item.recipe_count} Rezept${item.recipe_count === 1 ? '' : 'e'}`;

    return (
      <View style={[styles.card, { backgroundColor: theme.card }]}>
        <View style={[styles.rankBadge, { backgroundColor: medalColor }]}>
          <Text style={[styles.rankText, { color: theme.text }]}>{rank}</Text>
        </View>
        <View style={styles.cardContent}>
          <View style={styles.cardHeader}>
            <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>{item.username}</Text>
            <View style={[styles.scorePill, mainScore > 0 ? styles.scorePillActive : { backgroundColor: theme.border }]}>
              <Text style={[styles.scoreText, { color: theme.subtext }]}>{mainScore} Pkt</Text>
            </View>
          </View>
          <View style={styles.userMeta}>
            <Text style={[styles.metaText, { color: theme.subtext }]} numberOfLines={1}>{subLabel}</Text>
            {userSort !== 'total' && (
              <Text style={[styles.metaText, { color: theme.subtext }]}>Gesamt {item.total_score} Pkt</Text>
            )}
          </View>
          {userSort !== 'avg' && (
            <View style={styles.userScoreRow}>
              <Text style={[styles.metaText, { color: theme.subtext }]}>⌀ {item.avg_score} Pkt</Text>
              <Text style={[styles.metaText, { color: theme.subtext }]}>Best {item.best_score} Pkt</Text>
            </View>
          )}
        </View>
      </View>
    );
  };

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

      {/* View-Toggle: Rezepte / Nutzer */}
      <View style={[styles.viewToggle, { backgroundColor: theme.card }]}>
        {(['rezepte', 'nutzer'] as RankingView[]).map(v => (
          <TouchableOpacity
            key={v}
            style={[styles.viewToggleBtn, view === v && { backgroundColor: theme.text }]}
            onPress={() => setView(v)}
          >
            <Text style={[styles.viewToggleText, { color: view === v ? theme.bg : theme.subtext }]}>
              {v === 'rezepte' ? 'Rezepte' : 'Nutzer'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.text} />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : view === 'nutzer' ? (
        <>
          {/* Sortier-Toggle für Nutzer-Ranking */}
          <View style={[styles.sortRow, { borderBottomColor: theme.border }]}>
            {USER_SORT_OPTIONS.map(o => (
              <TouchableOpacity
                key={o.key}
                style={[styles.sortBtn, userSort === o.key && { borderBottomColor: theme.text, borderBottomWidth: 2 }]}
                onPress={() => setUserSort(o.key)}
              >
                <Text style={[styles.sortText, { color: userSort === o.key ? theme.text : theme.subtext }]}>
                  {o.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {sortedUsers.length === 0 ? (
            <View style={styles.centered}>
              <Text style={[styles.emptyText, { color: theme.subtext }]}>Noch keine Nutzer mit Rezepten</Text>
            </View>
          ) : (
            <FlatList
              data={sortedUsers}
              keyExtractor={u => u.user_id}
              renderItem={renderUserItem}
              contentContainerStyle={[styles.list, settings.showMyRankingBadge && myUserRank && { paddingBottom: 80 }]}
              maxToRenderPerBatch={15}
              windowSize={5}
              removeClippedSubviews={true}
              updateCellsBatchingPeriod={50}
              initialNumToRender={10}
            />
          )}
          {settings.showMyRankingBadge && myUserRank && (
            <View style={[styles.myBadge, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
              <View style={[styles.myBadgeRank, { backgroundColor: theme.accent }]}>
                <Text style={[styles.myBadgeRankText, { color: theme.bg }]}>#{myUserRank.rank}</Text>
              </View>
              <View style={styles.myBadgeInfo}>
                <Text style={[styles.myBadgeName, { color: theme.text }]}>Du</Text>
                <Text style={[styles.myBadgeSub, { color: theme.subtext }]}>
                  {userSort === 'total'
                    ? `${myUserRank.entry.total_score} Pkt gesamt · ⌀ ${myUserRank.entry.avg_score} Pkt`
                    : userSort === 'avg'
                    ? `⌀ ${myUserRank.entry.avg_score} Pkt · Gesamt ${myUserRank.entry.total_score} Pkt`
                    : `Best ${myUserRank.entry.best_score} Pkt · ${myUserRank.entry.best_recipe_title}`}
                </Text>
              </View>
            </View>
          )}
        </>
      ) : (
        <>
          {/* Kategorie-Filter für Rezept-Ranking */}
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
              contentContainerStyle={[styles.list, settings.showMyRankingBadge && myRecipeRank && { paddingBottom: 80 }]}
              maxToRenderPerBatch={15}
              windowSize={5}
              removeClippedSubviews={true}
              updateCellsBatchingPeriod={50}
              initialNumToRender={10}
            />
          )}
          {settings.showMyRankingBadge && myRecipeRank && (
            <View style={[styles.myBadge, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
              <View style={[styles.myBadgeRank, { backgroundColor: theme.accent }]}>
                <Text style={[styles.myBadgeRankText, { color: theme.bg }]}>#{myRecipeRank.rank}</Text>
              </View>
              <View style={styles.myBadgeInfo}>
                <Text style={[styles.myBadgeName, { color: theme.text }]} numberOfLines={1}>
                  {myRecipeRank.entry.title}
                </Text>
                <Text style={[styles.myBadgeSub, { color: theme.subtext }]}>
                  Dein bestes Rezept · {Math.round(myRecipeRank.entry.score * 100)} Pkt
                </Text>
              </View>
            </View>
          )}
        </>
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
  viewToggle: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 10,
    padding: 3,
  },
  viewToggleBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  viewToggleText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
  },
  sortRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  sortBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  sortText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
  },
  userMeta: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 2,
  },
  userScoreRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  myBadge: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 0.5,
    gap: 12,
  },
  myBadgeRank: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  myBadgeRankText: {
    fontFamily: fonts.label,
    fontSize: 15,
  },
  myBadgeInfo: {
    flex: 1,
  },
  myBadgeName: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
  },
  myBadgeSub: {
    fontFamily: fonts.body,
    fontSize: 12,
    marginTop: 1,
  },
});
