import {
  View, Text, StyleSheet, ScrollView, Switch, TextInput,
  TouchableOpacity, ActivityIndicator, Alert,
} from 'react-native';
import { useState, useEffect, useCallback } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { useTheme } from '../lib/SettingsContext';
import { fonts } from '../lib/theme';

type GroupPrefs = {
  vegan: boolean;
  vegetarian: boolean;
  pescetarian: boolean;
  low_carb: boolean;
  keto: boolean;
  gluten_free: boolean;
  lactose_free: boolean;
  fructose_free: boolean;
  histamine_free: boolean;
  diabetes_friendly: boolean;
  halal: boolean;
  kosher: boolean;
  max_prep_time: string;
};

const DEFAULT_PREFS: GroupPrefs = {
  vegan: false,
  vegetarian: false,
  pescetarian: false,
  low_carb: false,
  keto: false,
  gluten_free: false,
  lactose_free: false,
  fructose_free: false,
  histamine_free: false,
  diabetes_friendly: false,
  halal: false,
  kosher: false,
  max_prep_time: '',
};

const TOGGLE_LABELS: { key: keyof Omit<GroupPrefs, 'max_prep_time'>; label: string }[] = [
  { key: 'vegan',            label: '🌱 Vegan' },
  { key: 'vegetarian',       label: '🥗 Vegetarisch' },
  { key: 'pescetarian',      label: '🐟 Pescetarisch' },
  { key: 'low_carb',         label: '🥦 Low Carb' },
  { key: 'keto',             label: '🧀 Keto' },
  { key: 'gluten_free',      label: '🌾 Glutenfrei' },
  { key: 'lactose_free',     label: '🥛 Laktosefrei' },
  { key: 'fructose_free',    label: '🍎 Fruktosefrei' },
  { key: 'histamine_free',   label: '⚕️ Histaminarm' },
  { key: 'diabetes_friendly',label: '💉 Diabetikerfreundlich' },
  { key: 'halal',            label: '☪️ Halal' },
  { key: 'kosher',           label: '✡️ Koscher' },
];

export const GroupPreferencesScreen = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { groupId, groupName } = useRoute<any>().params as { groupId: string; groupName: string };

  const [prefs, setPrefs] = useState<GroupPrefs>(DEFAULT_PREFS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from('group_preferences')
        .select('*')
        .eq('group_id', groupId)
        .single();
      if (data) {
        setPrefs({
          vegan:             data.vegan             ?? false,
          vegetarian:        data.vegetarian        ?? false,
          pescetarian:       data.pescetarian       ?? false,
          low_carb:          data.low_carb          ?? false,
          keto:              data.keto              ?? false,
          gluten_free:       data.gluten_free       ?? false,
          lactose_free:      data.lactose_free      ?? false,
          fructose_free:     data.fructose_free     ?? false,
          histamine_free:    data.histamine_free    ?? false,
          diabetes_friendly: data.diabetes_friendly ?? false,
          halal:             data.halal             ?? false,
          kosher:            data.kosher            ?? false,
          max_prep_time:     data.max_prep_time ? String(data.max_prep_time) : '',
        });
      }
      setLoading(false);
    };
    load();
  }, [groupId]);

  const toggle = useCallback((key: keyof Omit<GroupPrefs, 'max_prep_time'>) => {
    setPrefs(p => ({ ...p, [key]: !p[key] }));
  }, []);

  const handleSave = useCallback(async () => {
    setSaving(true);
    const parsed = parseInt(prefs.max_prep_time, 10);
    const maxTime = prefs.max_prep_time && !isNaN(parsed) ? parsed : null;
    const { error } = await supabase
      .from('group_preferences')
      .upsert(
        {
          group_id:          groupId,
          vegan:             prefs.vegan,
          vegetarian:        prefs.vegetarian,
          pescetarian:       prefs.pescetarian,
          low_carb:          prefs.low_carb,
          keto:              prefs.keto,
          gluten_free:       prefs.gluten_free,
          lactose_free:      prefs.lactose_free,
          fructose_free:     prefs.fructose_free,
          histamine_free:    prefs.histamine_free,
          diabetes_friendly: prefs.diabetes_friendly,
          halal:             prefs.halal,
          kosher:            prefs.kosher,
          max_prep_time:     maxTime,
          updated_at:        new Date().toISOString(),
        },
        { onConflict: 'group_id' },
      );
    setSaving(false);
    if (error) {
      Alert.alert('Fehler', 'Einstellungen konnten nicht gespeichert werden.');
      return;
    }
    navigation.goBack();
  }, [prefs, groupId, navigation]);

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg, paddingTop: insets.top }]}>
        <ActivityIndicator color={theme.text} />
      </View>
    );
  }

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top + 8, borderBottomColor: theme.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={[styles.backText, { color: theme.text }]}>‹</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
          Gruppeneinstellungen
        </Text>
        <View style={styles.backBtn} />
      </View>

      <View style={{ padding: 16, gap: 16 }}>
        <Text style={[styles.groupName, { color: theme.subtext }]}>{groupName}</Text>

        <View style={[styles.section, { backgroundColor: theme.card }]}>
          <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Diätpräferenzen</Text>
          <Text style={[styles.sectionDesc, { color: theme.subtext }]}>
            Gelten zusätzlich zu den persönlichen Präferenzen aller Mitglieder.
          </Text>
          {TOGGLE_LABELS.map(({ key, label }, i) => (
            <View
              key={key}
              style={[
                styles.toggleRow,
                { borderBottomColor: theme.border },
                i === TOGGLE_LABELS.length - 1 && { borderBottomWidth: 0 },
              ]}
            >
              <Text style={[styles.toggleLabel, { color: theme.text }]}>{label}</Text>
              <Switch
                value={prefs[key]}
                onValueChange={() => toggle(key)}
                trackColor={{ false: theme.border, true: theme.accent }}
                thumbColor="#fff"
              />
            </View>
          ))}
        </View>

        <View style={[styles.section, { backgroundColor: theme.card }]}>
          <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Zubereitungszeit</Text>
          <Text style={[styles.sectionDesc, { color: theme.subtext }]}>
            Maximale Zeit in Minuten. Leer lassen für kein Limit.
          </Text>
          <TextInput
            style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.bg }]}
            value={prefs.max_prep_time}
            onChangeText={v => setPrefs(p => ({ ...p, max_prep_time: v.replace(/[^0-9]/g, '') }))}
            keyboardType="number-pad"
            placeholder="z.B. 30"
            placeholderTextColor={theme.subtext}
          />
        </View>

        <TouchableOpacity
          style={[styles.saveBtn, { backgroundColor: theme.accent, opacity: saving ? 0.6 : 1 }]}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={[styles.saveBtnText, { color: theme.bg }]}>
            {saving ? 'Wird gespeichert…' : 'Speichern'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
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
  groupName: { fontFamily: fonts.body, fontSize: 13, textAlign: 'center', marginTop: -8 },
  section: { borderRadius: 12, padding: 16, gap: 8 },
  sectionTitle: {
    fontFamily: fonts.label,
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  sectionDesc: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, marginBottom: 4 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 0.5,
  },
  toggleLabel: { fontFamily: fonts.body, fontSize: 16 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.body,
    fontSize: 16,
    marginTop: 4,
  },
  saveBtn: { paddingVertical: 14, borderRadius: 10, alignItems: 'center' },
  saveBtnText: { fontFamily: fonts.label, fontSize: 16 },
});
