import { View, Text, StyleSheet, ScrollView, Switch, TextInput, TouchableOpacity } from 'react-native';
import { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { usePreferencesContext } from '../lib/PreferencesContext';
import { useTheme } from '../lib/SettingsContext';
import { fonts } from '../lib/theme';
import { Preferences } from '../hooks/usePreferences';

export const DietPreferencesScreen = () => {
  const navigation = useNavigation();
  const { preferences, savePreferences } = usePreferencesContext();
  const theme = useTheme();
  // 0 = kein Limit. useRecipes.ts:88 filtert nur bei einem Wert > 0.
  const [limitTime, setLimitTime] = useState(preferences.max_prep_time > 0);

  const toggle = (key: keyof Preferences) => {
    if (typeof preferences[key] === 'boolean') {
      savePreferences({ ...preferences, [key]: !preferences[key] });
    }
  };

  const row = (label: string, key: keyof Preferences) => (
    <View style={[styles.row, { borderBottomColor: theme.border }]} key={key}>
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
      <Switch
        value={preferences[key] as boolean}
        onValueChange={() => toggle(key)}
        trackColor={{ true: theme.accent }}
      />
    </View>
  );

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={[styles.back, { color: theme.text }]}>←</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.text }]}>Ernährungseinstellungen</Text>
        <View style={{ width: 32 }} />
      </View>

      <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Ernährungsstil</Text>
      <View style={[styles.section, { backgroundColor: theme.card }]}>
        {row('Vegan', 'vegan')}
        {row('Vegetarisch', 'vegetarian')}
        {row('Pescetarisch', 'pescetarian')}
        {row('Low Carb', 'low_carb')}
        {row('Keto', 'keto')}
      </View>

      <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Unverträglichkeiten</Text>
      <View style={[styles.section, { backgroundColor: theme.card }]}>
        {row('Glutenfrei', 'gluten_free')}
        {row('Laktosefrei', 'lactose_free')}
        {row('Fruktosearm', 'fructose_free')}
        {row('Histaminarm', 'histamine_free')}
        {row('Diabetesgerecht', 'diabetes_friendly')}
      </View>

      <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Weitere</Text>
      <View style={[styles.section, { backgroundColor: theme.card }]}>
        {row('Halal', 'halal')}
        {row('Koscher', 'kosher')}
      </View>

      <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Zubereitungszeit</Text>
      <View style={[styles.section, { backgroundColor: theme.card }]}>
        <View style={[styles.row, { borderBottomColor: theme.border }]}>
          <Text style={[styles.label, { color: theme.text }]}>Zeit begrenzen</Text>
          <Switch
            value={limitTime}
            onValueChange={value => {
              setLimitTime(value);
              // Aus = 0 = wirklich kein Limit. Vorher stand hier 120, was den
              // Filter stillschweigend aktiv liess, obwohl der Schalter aus war.
              // Beim Einschalten ohne bisherigen Wert auf 60 Minuten starten.
              if (!value) savePreferences({ ...preferences, max_prep_time: 0 });
              else if (!preferences.max_prep_time) savePreferences({ ...preferences, max_prep_time: 60 });
            }}
            trackColor={{ true: theme.accent }}
          />
        </View>
        {limitTime && (
          <View style={styles.timeRow}>
            <Text style={[styles.label, { color: theme.text }]}>Maximale Minuten</Text>
            <TextInput
              style={[styles.timeInput, { borderColor: theme.border, color: theme.text }]}
              value={String(preferences.max_prep_time)}
              onChangeText={value => {
                const n = parseInt(value);
                if (!isNaN(n)) savePreferences({ ...preferences, max_prep_time: n });
              }}
              keyboardType="numeric"
              maxLength={3}
            />
          </View>
        )}
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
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
  sectionTitle: {
    fontFamily: fonts.label,
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: 16,
    marginTop: 24,
    marginBottom: 6,
  },
  section: { borderRadius: 12, marginHorizontal: 16, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
  },
  label: { fontFamily: fonts.body, fontSize: 16 },
  timeRow: { paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  timeInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
    fontFamily: fonts.body,
    fontSize: 16,
    width: 72,
    textAlign: 'center',
  },
});
