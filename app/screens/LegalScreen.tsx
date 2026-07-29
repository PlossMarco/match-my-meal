import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking, Alert } from 'react-native';
import { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../lib/SettingsContext';
import { fonts } from '../lib/theme';
import { LegalBlock, privacyPolicy, imprint, LEGAL_LAST_UPDATED } from '../lib/legalContent';

const CONTACT_EMAIL = 'support@matchmymeal.app';

type Tab = 'privacy' | 'imprint';

export const LegalScreen = () => {
  const navigation = useNavigation();
  const theme = useTheme();
  const [tab, setTab] = useState<Tab>('privacy');

  const openMail = () => {
    Linking.openURL(`mailto:${CONTACT_EMAIL}`).catch(() =>
      Alert.alert('Fehler', `Bitte schreibe uns an ${CONTACT_EMAIL}.`)
    );
  };

  const renderBlock = (block: LegalBlock, index: number) => {
    switch (block.type) {
      case 'section':
        return (
          <Text key={index} style={[styles.sectionTitle, { color: theme.text }]}>
            {block.title}
          </Text>
        );

      case 'text':
        return (
          <Text key={index} style={[styles.paragraph, { color: theme.text }]}>
            {block.text}
          </Text>
        );

      case 'bullets':
        return (
          <View key={index} style={styles.bulletGroup}>
            {block.items.map((item, i) => (
              <View key={i} style={styles.bulletRow}>
                <Text style={[styles.bullet, { color: theme.subtext }]}>•</Text>
                <Text style={[styles.bulletText, { color: theme.text }]}>{item}</Text>
              </View>
            ))}
          </View>
        );

      case 'pairs':
        return (
          <View key={index}>
            {block.caption && (
              <Text style={[styles.paragraph, { color: theme.text }]}>{block.caption}</Text>
            )}
            <View style={[styles.pairCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              {block.pairs.map(([label, value], i) => (
                <View
                  key={i}
                  style={[
                    styles.pairRow,
                    i < block.pairs.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.border },
                  ]}
                >
                  <Text style={[styles.pairLabel, { color: theme.text }]}>{label}</Text>
                  <Text style={[styles.pairValue, { color: theme.subtext }]}>{value}</Text>
                </View>
              ))}
            </View>
          </View>
        );
    }
  };

  const tabButton = (value: Tab, label: string) => {
    const active = tab === value;
    return (
      <TouchableOpacity
        style={[
          styles.tab,
          { borderBottomColor: active ? theme.accent : 'transparent' },
        ]}
        onPress={() => setTab(value)}
        activeOpacity={0.7}
      >
        <Text style={[styles.tabLabel, { color: active ? theme.text : theme.subtext }]}>
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  const blocks = tab === 'privacy' ? privacyPolicy : imprint;

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={[styles.back, { color: theme.text }]}>←</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.text }]}>Datenschutz & Impressum</Text>
        <View style={{ width: 32 }} />
      </View>

      <View style={[styles.tabBar, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
        {tabButton('privacy', 'Datenschutz')}
        {tabButton('imprint', 'Impressum')}
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {tab === 'privacy' && (
          <Text style={[styles.meta, { color: theme.subtext }]}>Stand: {LEGAL_LAST_UPDATED}</Text>
        )}

        {blocks.map(renderBlock)}

        <TouchableOpacity
          style={[styles.mailButton, { borderColor: theme.border }]}
          onPress={openMail}
          activeOpacity={0.7}
        >
          <Text style={[styles.mailText, { color: theme.accent }]}>{CONTACT_EMAIL}</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 60,
    paddingBottom: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
  },
  back: { fontSize: 28, width: 32 },
  title: { fontSize: 17, fontFamily: fonts.bodyMedium },
  tabBar: { flexDirection: 'row', borderBottomWidth: 1 },
  tab: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    borderBottomWidth: 2,
  },
  tabLabel: { fontSize: 15, fontFamily: fonts.bodyMedium },
  content: { padding: 20 },
  meta: { fontSize: 13, fontFamily: fonts.body, marginBottom: 20 },
  sectionTitle: {
    fontSize: 15,
    fontFamily: fonts.label,
    marginTop: 26,
    marginBottom: 10,
  },
  paragraph: { fontSize: 15, fontFamily: fonts.body, lineHeight: 23, marginBottom: 12 },
  bulletGroup: { marginBottom: 12 },
  bulletRow: { flexDirection: 'row', marginBottom: 8, paddingRight: 8 },
  bullet: { fontSize: 15, lineHeight: 23, width: 18 },
  bulletText: { flex: 1, fontSize: 15, fontFamily: fonts.body, lineHeight: 23 },
  pairCard: {
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 14,
    overflow: 'hidden',
  },
  pairRow: { paddingVertical: 12, paddingHorizontal: 14 },
  pairLabel: { fontSize: 14, fontFamily: fonts.bodyMedium, marginBottom: 3 },
  pairValue: { fontSize: 14, fontFamily: fonts.body, lineHeight: 20 },
  mailButton: {
    marginTop: 28,
    paddingVertical: 14,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
  },
  mailText: { fontSize: 15, fontFamily: fonts.bodyMedium },
});
