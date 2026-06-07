import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, Image, Alert,
} from 'react-native';
import { useState, useEffect } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { useTheme } from '../lib/SettingsContext';
import { fonts } from '../lib/theme';
import { Recipe } from '../types';

export const GroupMatchesScreen = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { groupId, groupName } = useRoute<any>().params as { groupId: string; groupName: string };

  const [matches, setMatches] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [memberCount, setMemberCount] = useState(0);
  const [swipedCount, setSwipedCount] = useState(0);
  const [leaderId, setLeaderId] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [leaderMaxPrepTime, setLeaderMaxPrepTime] = useState<number | null>(null);

  useEffect(() => {
    const load = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setCurrentUserId(session?.user?.id ?? null);

      const { data: groupRow } = await supabase
        .from('groups')
        .select('leader_id, selected_recipe_id')
        .eq('id', groupId)
        .single();
      const foundLeaderId = groupRow?.leader_id ?? null;
      setLeaderId(foundLeaderId);
      setSelectedRecipeId(groupRow?.selected_recipe_id ?? null);

      let maxPrepTime: number | null = null;
      if (foundLeaderId) {
        const { data: leaderPrefs } = await supabase
          .from('user_preferences')
          .select('max_prep_time')
          .eq('user_id', foundLeaderId)
          .single();
        maxPrepTime = leaderPrefs?.max_prep_time ?? null;
      }
      // Gruppen-Präferenz: striktester Wert gewinnt
      const { data: groupPrefs } = await supabase
        .from('group_preferences')
        .select('max_prep_time')
        .eq('group_id', groupId)
        .single();
      if (groupPrefs?.max_prep_time) {
        maxPrepTime = maxPrepTime
          ? Math.min(maxPrepTime, groupPrefs.max_prep_time)
          : groupPrefs.max_prep_time;
      }
      setLeaderMaxPrepTime(maxPrepTime);

      const { data: members } = await supabase
        .from('group_members')
        .select('user_id')
        .eq('group_id', groupId)
        .is('suspended_at', null);

      const total = members?.length ?? 0;
      setMemberCount(total);

      if (total === 0) { setLoading(false); return; }

      const { data: swipes } = await supabase
        .from('group_swipes')
        .select('recipe_id, user_id, liked')
        .eq('group_id', groupId)
        .is('suspended_at', null);

      if (!swipes?.length) { setMatches([]); setLoading(false); return; }

      // Wie viele Mitglieder haben überhaupt schon geswipt?
      const usersWhoSwiped = new Set(swipes.map((s: { user_id: string }) => s.user_id));
      setSwipedCount(usersWhoSwiped.size);

      // Likes pro Rezept zählen
      const likesByRecipe: Record<string, Set<string>> = {};
      for (const s of swipes as { recipe_id: string; user_id: string; liked: boolean }[]) {
        if (!s.liked) continue;
        if (!likesByRecipe[s.recipe_id]) likesByRecipe[s.recipe_id] = new Set();
        likesByRecipe[s.recipe_id].add(s.user_id);
      }

      // Match = alle Mitglieder haben das Rezept geliked
      const matchedIds = Object.entries(likesByRecipe)
        .filter(([, users]) => users.size >= total)
        .map(([id]) => id);

      if (!matchedIds.length) { setMatches([]); setLoading(false); return; }

      let recipesQuery = supabase
        .from('recipes')
        .select('*')
        .in('id', matchedIds);

      if (maxPrepTime) {
        recipesQuery = recipesQuery.lte('prep_time', maxPrepTime);
      }

      const { data: recipes } = await recipesQuery;
      setMatches(recipes ?? []);
      setLoading(false);
    };

    load();
  }, [groupId]);

  const handleSelect = async (recipeId: string) => {
    Alert.alert(
      'Das kochen wir!',
      'Dieses Rezept als heutiges Gruppenrezept auswählen?',
      [
        { text: 'Abbrechen', style: 'cancel' },
        {
          text: 'Auswählen',
          onPress: async () => {
            setSelecting(true);
            await supabase
              .from('groups')
              .update({ selected_recipe_id: recipeId })
              .eq('id', groupId);
            setSelectedRecipeId(recipeId);
            setSelecting(false);
          },
        },
      ]
    );
  };

  const isLeader = leaderId === currentUserId;

  const renderItem = ({ item }: { item: Recipe }) => {
    const isSelected = item.id === selectedRecipeId;
    return (
      <TouchableOpacity
        style={[
          styles.card,
          { backgroundColor: theme.card, borderColor: isSelected ? theme.accent : theme.border },
          isSelected && styles.cardSelected,
        ]}
        onPress={() => navigation.navigate('RecipeDetail', { recipeId: item.id })}
        activeOpacity={0.75}
      >
        {item.image_url ? (
          <Image source={{ uri: item.image_url }} style={styles.cardImage} />
        ) : (
          <View style={[styles.imagePlaceholder, { backgroundColor: theme.border }]}>
            <Text style={styles.placeholderEmoji}>🍽️</Text>
          </View>
        )}
        <View style={styles.cardBody}>
          <View style={styles.cardTitleRow}>
            <Text style={[styles.cardTitle, { color: theme.text, flex: 1 }]}>{item.title}</Text>
            {isSelected && <Text style={styles.selectedEmoji}>👑</Text>}
          </View>
          <View style={styles.tags}>
            <View style={styles.tag}>
              <Text style={styles.tagText}>⏱ {item.prep_time} Min</Text>
            </View>
            {item.vegan && (
              <View style={[styles.tag, styles.tagGreen]}>
                <Text style={styles.tagText}>🌱 Vegan</Text>
              </View>
            )}
            {item.vegetarian && !item.vegan && (
              <View style={[styles.tag, styles.tagGreen]}>
                <Text style={styles.tagText}>🥗 Vegetarisch</Text>
              </View>
            )}
          </View>
          {isLeader && !isSelected && (
            <TouchableOpacity
              style={[styles.selectBtn, { backgroundColor: theme.accent, opacity: selecting ? 0.5 : 1 }]}
              onPress={() => handleSelect(item.id)}
              disabled={selecting}
            >
              <Text style={[styles.selectBtnText, { color: theme.bg }]}>Das kochen wir!</Text>
            </TouchableOpacity>
          )}
          {isSelected && (
            <View style={[styles.selectedBadge, { backgroundColor: theme.accent + '22' }]}>
              <Text style={[styles.selectedBadgeText, { color: theme.accent }]}>Heutiges Gruppenrezept</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top + 8, borderBottomColor: theme.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={[styles.backText, { color: theme.text }]}>‹</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
          Matches · {groupName}
        </Text>
        <View style={styles.backBtn} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.text} />
        </View>
      ) : matches.length > 0 ? (
        <FlatList
          data={matches}
          keyExtractor={r => r.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          ListHeaderComponent={
            <View style={{ gap: 8, marginBottom: 4 }}>
              <View style={[styles.progressBox, { backgroundColor: theme.card }]}>
                <Text style={[styles.progressText, { color: theme.subtext }]}>
                  {swipedCount} von {memberCount}{' '}
                  {memberCount === 1 ? 'Mitglied hat' : 'Mitgliedern haben'} geswipt
                </Text>
              </View>
              {leaderMaxPrepTime && (
                <View style={[styles.progressBox, { backgroundColor: theme.card }]}>
                  <Text style={[styles.progressText, { color: theme.subtext }]}>
                    ⏱ Gefiltert: bis {leaderMaxPrepTime} Min Zubereitungszeit
                  </Text>
                </View>
              )}
            </View>
          }
        />
      ) : (
        <View style={styles.centered}>
          <Text style={styles.emptyEmoji}>🤷</Text>
          <Text style={[styles.emptyTitle, { color: theme.text }]}>Noch keine Matches</Text>
          <Text style={[styles.emptySub, { color: theme.subtext }]}>
            {swipedCount === 0
              ? 'Niemand hat bisher geswipt.'
              : `${swipedCount} von ${memberCount} ${memberCount === 1 ? 'Mitglied hat' : 'Mitgliedern haben'} geswipt – kein gemeinsames Rezept.`}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 12,
    borderBottomWidth: 0.5,
  },
  backBtn: { width: 40, alignItems: 'flex-start' },
  backText: { fontSize: 32, lineHeight: 36 },
  headerTitle: { fontFamily: fonts.display, flex: 1, fontSize: 18, textAlign: 'center' },
  progressBox: {
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
    marginBottom: 4,
  },
  progressText: { fontFamily: fonts.body, fontSize: 14 },
  card: {
    borderRadius: 14,
    borderWidth: 0.5,
    overflow: 'hidden',
  },
  cardSelected: { borderWidth: 2 },
  cardImage: { width: '100%', height: 160 },
  imagePlaceholder: {
    width: '100%',
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderEmoji: { fontSize: 48 },
  cardBody: { padding: 14 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  cardTitle: { fontFamily: fonts.display, fontSize: 18 },
  selectedEmoji: { fontSize: 20, marginLeft: 8 },
  tags: { flexDirection: 'row', gap: 8 },
  selectBtn: {
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  selectBtnText: { fontFamily: fonts.label, fontSize: 15 },
  selectedBadge: {
    marginTop: 10,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  selectedBadgeText: { fontFamily: fonts.bodyMedium, fontSize: 13 },
  tag: { backgroundColor: '#f0f0f0', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  tagGreen: { backgroundColor: '#e8f5e9' },
  tagText: { fontFamily: fonts.body, fontSize: 12, color: '#555' },
  emptyEmoji: { fontSize: 56, marginBottom: 16 },
  emptyTitle: { fontFamily: fonts.display, fontSize: 22, marginBottom: 8 },
  emptySub: { fontFamily: fonts.body, fontSize: 15, textAlign: 'center', lineHeight: 22 },
});
