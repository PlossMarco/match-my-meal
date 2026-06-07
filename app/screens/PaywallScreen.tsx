import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ActivityIndicator,
  Alert, ScrollView, SafeAreaView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { usePurchases } from '../hooks/usePurchases';
import { useTheme } from '../lib/SettingsContext';

const PRO_FEATURES = [
  { icon: 'heart',         label: 'Unbegrenzte Favoriten' },
  { icon: 'restaurant',   label: 'Unbegrenzte Rezepte erstellen' },
  { icon: 'people',       label: 'Unbegrenzte Gruppen & Mitglieder' },
  { icon: 'leaf',         label: '„Aber vegan"-Alternativen' },
  { icon: 'bar-chart',    label: 'Creator-Statistiken (Aufrufe & Saves)' },
  { icon: 'ribbon',       label: 'Pro-Badge im Profil' },
];

export function PaywallScreen() {
  const navigation = useNavigation();
  const theme = useTheme();
  const { offering, purchasePackage, restorePurchases } = usePurchases();
  const [selected, setSelected] = useState<'monthly' | 'yearly'>('yearly');
  const [loading, setLoading] = useState(false);

  const monthlyPrice = offering?.monthly?.product.priceString ?? '€2,99';
  const yearlyPrice  = offering?.annual?.product.priceString  ?? '€19,99';

  const handlePurchase = async () => {
    setLoading(true);
    try {
      const success = await purchasePackage(selected);
      if (success) navigation.goBack();
    } catch {
      Alert.alert('Fehler', 'Kauf konnte nicht abgeschlossen werden. Bitte versuche es erneut.');
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async () => {
    setLoading(true);
    try {
      const restored = await restorePurchases();
      if (restored) {
        Alert.alert('Wiederhergestellt', 'Dein Pro-Zugang wurde wiederhergestellt.', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } else {
        Alert.alert('Kein Abo gefunden', 'Es wurde kein aktives Abo für dieses Konto gefunden.');
      }
    } catch {
      Alert.alert('Fehler', 'Wiederherstellung fehlgeschlagen.');
    } finally {
      setLoading(false);
    }
  };

  const s = styles(theme);

  return (
    <SafeAreaView style={s.safe}>
      <TouchableOpacity style={s.closeBtn} onPress={() => navigation.goBack()}>
        <Ionicons name="close" size={24} color={theme.subtext} />
      </TouchableOpacity>

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <Text style={s.badge}>PRO</Text>
        <Text style={s.title}>Match My Meal Pro</Text>
        <Text style={s.subtitle}>Alle Features. Keine Limits.</Text>

        <View style={s.featureList}>
          {PRO_FEATURES.map(f => (
            <View key={f.label} style={s.featureRow}>
              <Ionicons name={f.icon as any} size={18} color="#6F9D2E" style={s.featureIcon} />
              <Text style={s.featureLabel}>{f.label}</Text>
            </View>
          ))}
        </View>

        <View style={s.plans}>
          <TouchableOpacity
            style={[s.planCard, selected === 'yearly' && s.planCardSelected]}
            onPress={() => setSelected('yearly')}
          >
            <View style={s.planBadge}>
              <Text style={s.planBadgeText}>44% günstiger</Text>
            </View>
            <Text style={[s.planTitle, selected === 'yearly' && s.planTitleSelected]}>Jährlich</Text>
            <Text style={[s.planPrice, selected === 'yearly' && s.planPriceSelected]}>{yearlyPrice}</Text>
            <Text style={[s.planSub, selected === 'yearly' && s.planSubSelected]}>
              ≈ {offering?.annual?.product ? `${(offering.annual.product.price / 12).toFixed(2).replace('.', ',')} €/Monat` : '€1,67/Monat'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[s.planCard, selected === 'monthly' && s.planCardSelected]}
            onPress={() => setSelected('monthly')}
          >
            <Text style={[s.planTitle, selected === 'monthly' && s.planTitleSelected]}>Monatlich</Text>
            <Text style={[s.planPrice, selected === 'monthly' && s.planPriceSelected]}>{monthlyPrice}</Text>
            <Text style={[s.planSub, selected === 'monthly' && s.planSubSelected]}>pro Monat</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={s.cta} onPress={handlePurchase} disabled={loading}>
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={s.ctaText}>Jetzt Pro werden</Text>
          }
        </TouchableOpacity>

        <Text style={s.legal}>
          Abo verlängert sich automatisch. Jederzeit kündbar in den App-Einstellungen.
        </Text>

        <TouchableOpacity onPress={handleRestore} disabled={loading}>
          <Text style={s.restore}>Kauf wiederherstellen</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  safe:               { flex: 1, backgroundColor: theme.bg },
  closeBtn:           { position: 'absolute', top: 52, right: 20, zIndex: 10, padding: 4 },
  scroll:             { padding: 24, paddingTop: 60, alignItems: 'center' },
  badge:              { backgroundColor: '#6F9D2E', color: '#fff', fontSize: 11, fontWeight: '700',
                        letterSpacing: 1.5, paddingHorizontal: 12, paddingVertical: 4,
                        borderRadius: 20, overflow: 'hidden', marginBottom: 16 },
  title:              { fontSize: 28, fontWeight: '700', color: theme.text, textAlign: 'center' },
  subtitle:           { fontSize: 15, color: theme.subtext, marginTop: 6, marginBottom: 28, textAlign: 'center' },
  featureList:        { width: '100%', marginBottom: 28 },
  featureRow:         { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  featureIcon:        { marginRight: 12 },
  featureLabel:       { fontSize: 15, color: theme.text },
  plans:              { flexDirection: 'row', gap: 12, width: '100%', marginBottom: 24 },
  planCard:           { flex: 1, borderRadius: 14, borderWidth: 1.5, borderColor: theme.border,
                        backgroundColor: theme.card, padding: 16, alignItems: 'center', minHeight: 110 },
  planCardSelected:   { borderColor: '#6F9D2E', backgroundColor: '#f0f7e8' },
  planBadge:          { backgroundColor: '#6F9D2E', borderRadius: 20, paddingHorizontal: 8,
                        paddingVertical: 2, marginBottom: 8 },
  planBadgeText:      { color: '#fff', fontSize: 10, fontWeight: '700' },
  planTitle:          { fontSize: 13, color: theme.subtext, fontWeight: '500', marginBottom: 4 },
  planTitleSelected:  { color: '#4a7a1e' },
  planPrice:          { fontSize: 20, fontWeight: '700', color: theme.text },
  planPriceSelected:  { color: '#4a7a1e' },
  planSub:            { fontSize: 11, color: theme.subtext, marginTop: 2 },
  planSubSelected:    { color: '#6F9D2E' },
  cta:                { backgroundColor: '#6F9D2E', borderRadius: 14, paddingVertical: 16,
                        width: '100%', alignItems: 'center', marginBottom: 12 },
  ctaText:            { color: '#fff', fontSize: 16, fontWeight: '700' },
  legal:              { fontSize: 11, color: theme.subtext, textAlign: 'center',
                        marginBottom: 12, lineHeight: 16 },
  restore:            { fontSize: 13, color: theme.subtext, textDecorationLine: 'underline',
                        marginBottom: 24 },
});
