import { View, Text, StyleSheet, ScrollView, Switch, TouchableOpacity, Linking, Alert } from 'react-native';
import { useEffect, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { supabase } from '../lib/supabase';
import { useSettings, useTheme, VersionDisplay } from '../lib/SettingsContext';
import { fonts } from '../lib/theme';
import { useProfile } from '../hooks/useProfile';
import { useHealthData } from '../hooks/useHealthData';

const APP_VERSION = '1.0.0';
const FEEDBACK_EMAIL = 'support@matchmymeal.app';

export const ProfileScreen = () => {
  const navigation = useNavigation<any>();
  const { settings, updateSettings } = useSettings();
  const theme = useTheme();
  const [email, setEmail] = useState('');
  const { profile } = useProfile();
  const health = useHealthData();
  const exertionLabels: Record<string, string> = { hoch: 'Hoch', mittel: 'Mittel', niedrig: 'Niedrig' };

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user?.email) setEmail(user.email);
    });
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const openFeedback = () => {
    Linking.openURL(`mailto:${FEEDBACK_EMAIL}?subject=Feedback%20Rezept-App`).catch(() =>
      Alert.alert('Fehler', `Bitte schreibe uns an ${FEEDBACK_EMAIL}.`)
    );
  };

  const showLegal = () => {
    Alert.alert('Datenschutz & Impressum', 'Inhalt folgt demnächst.');
  };

  // Wiederverwendbare Zeile mit Pfeil (Navigation)
  const navRow = (label: string, onPress: () => void, danger = false) => (
    <TouchableOpacity
      style={[styles.row, { borderBottomColor: theme.border }]}
      onPress={onPress}
      activeOpacity={0.6}
    >
      <Text style={[styles.rowLabel, { color: danger ? theme.destructive : theme.text }]}>{label}</Text>
      <Text style={[styles.chevron, { color: theme.subtext }]}>›</Text>
    </TouchableOpacity>
  );

  // Zeile mit statischem Wert (kein Pfeil)
  const valueRow = (label: string, value: string) => (
    <View style={[styles.row, { borderBottomColor: theme.border }]}>
      <Text style={[styles.rowLabel, { color: theme.text }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: theme.subtext }]}>{value}</Text>
    </View>
  );

  // Zeile mit Switch (optional: Info-Icon)
  const toggleRow = (label: string, value: boolean, onChange: (v: boolean) => void, info?: string) => (
    <View style={[styles.row, { borderBottomColor: theme.border }]}>
      <Text style={[styles.rowLabel, { color: theme.text }]}>{label}</Text>
      <View style={styles.rowRight}>
        {info && (
          <TouchableOpacity
            onPress={() => Alert.alert(label, info)}
            style={[styles.infoBtn, { borderColor: theme.subtext }]}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            activeOpacity={0.6}
          >
            <Text style={[styles.infoBtnText, { color: theme.subtext }]}>i</Text>
          </TouchableOpacity>
        )}
        <Switch value={value} onValueChange={onChange} trackColor={{ true: theme.accent }} />
      </View>
    </View>
  );

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Header mit Username und E-Mail */}
      <View style={[styles.headerBlock, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
        <Text style={[styles.headerWatermark, { color: theme.text }]} pointerEvents="none">
          Match{'\n'}My Meal
        </Text>
        <Text style={[styles.headerTitle, { color: theme.text }]}>
          {profile?.username ?? 'Profil'}
        </Text>
        {email ? <Text style={[styles.headerEmail, { color: theme.subtext }]}>{email}</Text> : null}
      </View>

      {/* Einstellungen */}
      <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Einstellungen</Text>
      <View style={[styles.section, { backgroundColor: theme.card }]}>
        {navRow('Ernährungseinstellungen', () => navigation.navigate('DietPreferences'))}
        {navRow('Ausgeblendete Rezepte', () => navigation.navigate('HiddenRecipes'))}
        {navRow('Account verwalten', () => navigation.navigate('Account'))}
      </View>

      {/* Gesundheitsdaten */}
      <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Gesundheitsdaten</Text>
      <View style={[styles.section, { backgroundColor: theme.card }]}>
        {toggleRow(
          'Health-Daten verbinden',
          health.hasPermission,
          v => { if (v) health.requestPermission(); else health.disconnect(); },
          'Liest deine heutigen Aktivitätsdaten (verbrannte Kalorien / Schritte) aus Apple Health bzw. Google Health Connect, um passende Rezepte aus deinen Favoriten vorzuschlagen.'
        )}
        {health.hasPermission && (
          <>
            {valueRow('Heute verbrannt', health.todayActiveCalories != null ? `${Math.round(health.todayActiveCalories)} kcal` : '–')}
            {valueRow('Anstrengung', health.exertionLevel ? exertionLabels[health.exertionLevel] : '–')}
          </>
        )}
      </View>

      {/* Rezept-Versionen */}
      <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Rezept-Varianten im Swipe</Text>
      <View style={[styles.section, { backgroundColor: theme.card }]}>
        {(
          [
            { value: 'best' as VersionDisplay, label: 'Nur beste Variante', sub: 'Höher bewertete Version erscheint' },
            { value: 'random' as VersionDisplay, label: 'Zufällig', sub: 'Eine zufällige Variante pro Rezept' },
            { value: 'all' as VersionDisplay, label: 'Alle Varianten', sub: 'Jede Version als eigene Karte' },
          ] as { value: VersionDisplay; label: string; sub: string }[]
        ).map(({ value, label, sub }, i, arr) => (
          <TouchableOpacity
            key={value}
            style={[
              styles.row,
              { borderBottomColor: theme.border },
              i === arr.length - 1 && { borderBottomWidth: 0 },
            ]}
            onPress={() => updateSettings({ versionDisplay: value })}
            activeOpacity={0.6}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowLabel, { color: theme.text }]}>{label}</Text>
              <Text style={[styles.rowSub, { color: theme.subtext }]}>{sub}</Text>
            </View>
            <View style={[
              styles.radioOuter,
              { borderColor: settings.versionDisplay === value ? theme.accent : theme.subtext },
            ]}>
              {settings.versionDisplay === value && (
                <View style={[styles.radioInner, { backgroundColor: theme.accent }]} />
              )}
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {/* Darstellung */}
      <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Darstellung</Text>
      <View style={[styles.section, { backgroundColor: theme.card }]}>
        {toggleRow('Dark Mode', settings.darkMode, v => updateSettings({ darkMode: v }), 'Wechselt die App zwischen hellem und dunklem Farbschema.')}
        {toggleRow('Mein Platz im Ranking', settings.showMyRankingBadge, v => updateSettings({ showMyRankingBadge: v }), 'Zeigt deine eigene Platzierung als Badge am unteren Rand des Rankings – aktualisiert sich je nach aktivem Sortierkriterium.')}
      </View>

      {/* Benachrichtigungen */}
      <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Benachrichtigungen</Text>
      <View style={[styles.section, { backgroundColor: theme.card }]}>
        {toggleRow('Push-Benachrichtigungen', settings.pushNotifications, v => updateSettings({ pushNotifications: v }), 'Sendet dir Benachrichtigungen bei neuen Matches in deinen Gruppen.')}
      </View>

      {/* Info */}
      <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Info</Text>
      <View style={[styles.section, { backgroundColor: theme.card }]}>
        {valueRow('App-Version', APP_VERSION)}
        {navRow('Feedback senden', openFeedback)}
        {navRow('Datenschutz & Impressum', showLegal)}
      </View>

      {/* Abmelden */}
      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Text style={styles.logoutText}>Abmelden</Text>
      </TouchableOpacity>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerBlock: {
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
    borderBottomWidth: 0.5,
    overflow: 'hidden',
  },
  headerWatermark: {
    position: 'absolute',
    bottom: -12,
    right: -8,
    fontFamily: fonts.display,
    fontSize: 72,
    lineHeight: 64,
    opacity: 0.05,
    textAlign: 'right',
  },
  headerTitle: { fontFamily: fonts.display, fontSize: 28 },
  headerEmail: { fontFamily: fonts.body, fontSize: 14, marginTop: 4 },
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
    paddingVertical: 14,
    borderBottomWidth: 0.5,
  },
  rowLabel: { fontFamily: fonts.body, fontSize: 16 },
  rowValue: { fontFamily: fonts.body, fontSize: 15 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  infoBtn: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBtnText: { fontFamily: fonts.body, fontSize: 11, lineHeight: 14 },
  chevron: { fontSize: 22, lineHeight: 24 },
  rowSub: { fontFamily: fonts.body, fontSize: 12, marginTop: 2 },
  radioOuter: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioInner: { width: 10, height: 10, borderRadius: 5 },
  logoutButton: {
    margin: 16,
    marginTop: 32,
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#e24b4a',
    alignItems: 'center',
  },
  logoutText: { fontFamily: fonts.bodyMedium, fontSize: 16, color: '#fff' },
});
