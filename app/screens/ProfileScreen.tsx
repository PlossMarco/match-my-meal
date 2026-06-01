import { View, Text, StyleSheet, TouchableOpacity, Switch, ScrollView, TextInput } from 'react-native';
import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { usePreferencesContext } from '../lib/PreferencesContext';
import { Preferences } from '../hooks/usePreferences';
import { useHiddenRecipes } from '../hooks/useHiddenRecipes';

export const ProfileScreen = () => {
  // Präferenzen, Ladezustand und Funktionen aus dem globalen Context
  const { preferences, loading, savePreferences, unhideRecipe } = usePreferencesContext();
  
  // Lokaler State ob die Zeitbegrenzung aktiv ist
  // Standard: aktiv wenn max_prep_time unter 120 Minuten
  const [limitTime, setLimitTime] = useState(preferences.max_prep_time < 120);
  
  // Ausgeblendete Rezepte mit Details aus useHiddenRecipes Hook
  const { hiddenRecipes } = useHiddenRecipes();

  // User ausloggen – App.tsx erkennt das über onAuthStateChange
  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  // Boolean Präferenz umschalten und sofort speichern
  const togglePreference = (key: keyof Preferences) => {
    if (typeof preferences[key] === 'boolean') {
      savePreferences({ ...preferences, [key]: !preferences[key] });
    }
  };

  // Wiederverwendbare Hilfsfunktion für Toggle Zeilen
  // Spart Code da alle Toggles gleich aussehen
  const renderToggle = (label: string, key: keyof Preferences) => (
    <View style={styles.row} key={key}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Switch
        value={preferences[key] as boolean}
        onValueChange={() => togglePreference(key)}
      />
    </View>
  );

  // Ladeindikator während Präferenzen geladen werden
  if (loading) {
    return (
      <View style={styles.centered}>
        <Text>Lädt...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>Profil</Text>

      {/* Ernährungsstile */}
      <Text style={styles.sectionTitle}>Ernährung</Text>
      <View style={styles.section}>
        {renderToggle('Vegan', 'vegan')}
        {renderToggle('Vegetarisch', 'vegetarian')}
        {renderToggle('Pescetarisch', 'pescetarian')}
        {renderToggle('Low Carb', 'low_carb')}
        {renderToggle('Keto', 'keto')}
      </View>

      {/* Unverträglichkeiten */}
      <Text style={styles.sectionTitle}>Unverträglichkeiten</Text>
      <View style={styles.section}>
        {renderToggle('Glutenfrei', 'gluten_free')}
        {renderToggle('Laktosefrei', 'lactose_free')}
        {renderToggle('Fruktosearm', 'fructose_free')}
        {renderToggle('Histaminarm', 'histamine_free')}
        {renderToggle('Diabetesgerecht', 'diabetes_friendly')}
      </View>

      {/* Religiöse Einschränkungen */}
      <Text style={styles.sectionTitle}>Weitere</Text>
      <View style={styles.section}>
        {renderToggle('Halal', 'halal')}
        {renderToggle('Koscher', 'kosher')}
      </View>

      {/* Zubereitungszeit Filter */}
      <Text style={styles.sectionTitle}>Zubereitungszeit</Text>
      <View style={styles.section}>
        {/* Toggle ob Zeitbegrenzung aktiv ist */}
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Zeit begrenzen</Text>
          <Switch
            value={limitTime}
            onValueChange={(value) => {
              setLimitTime(value);
              // Bei Deaktivierung max_prep_time auf 120 setzen (= kein Filter)
              if (!value) savePreferences({ ...preferences, max_prep_time: 120 });
            }}
          />
        </View>
        {/* Eingabefeld nur sichtbar wenn Zeitbegrenzung aktiv */}
        {limitTime && (
          <View style={styles.sliderRow}>
            <Text style={styles.rowLabel}>Maximale Minuten</Text>
            <TextInput
              style={styles.timeInput}
              value={String(preferences.max_prep_time)}
              onChangeText={(value) => {
                const num = parseInt(value);
                // Nur speichern wenn gültige Zahl eingegeben
                if (!isNaN(num)) savePreferences({ ...preferences, max_prep_time: num });
              }}
              keyboardType="numeric" // Nur Zahlentastatur anzeigen
              maxLength={3}          // Max 3 Stellen (999 Minuten)
            />
          </View>
        )}
      </View>

      {/* Ausgeblendete Rezepte – nur sichtbar wenn welche vorhanden */}
      {hiddenRecipes.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Ausgeblendete Rezepte</Text>
          <View style={styles.section}>
            {hiddenRecipes.map(recipe => (
              <View style={styles.row} key={recipe.id}>
                <Text style={styles.rowLabel}>{recipe.title}</Text>
                {/* Einblenden ruft unhideRecipe aus PreferencesContext auf */}
                <TouchableOpacity onPress={() => unhideRecipe(recipe.id)}>
                  <Text style={styles.unhideText}>Einblenden</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </>
      )}

      <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
        <Text style={styles.logoutButtonText}>Abmelden</Text>
      </TouchableOpacity>
    </ScrollView>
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
  },
  header: {
    fontSize: 28,
    fontWeight: '500',
    color: '#333',
    marginTop: 60,
    marginBottom: 24,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '500',
    color: '#888',
    marginBottom: 8,
    marginTop: 16,
    paddingHorizontal: 16,
    textTransform: 'uppercase', // Großbuchstaben für Sektionsüberschriften
    letterSpacing: 0.5,
  },
  section: {
    backgroundColor: 'white',
    borderRadius: 12,
    marginHorizontal: 16,
    overflow: 'hidden', // Verhindert dass Inhalt über abgerundete Ecken geht
  },
  row: {
    flexDirection: 'row',         // Label und Toggle nebeneinander
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,       // Dünne Trennlinie zwischen Zeilen
    borderBottomColor: '#eee',
  },
  rowLabel: {
    fontSize: 16,
    color: '#333',
  },
  sliderRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  timeInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 8,
    fontSize: 16,
    width: 80,
    textAlign: 'center',
  },
  unhideText: {
    color: '#333',
    fontSize: 14,
    fontWeight: '500',
  },
  logoutButton: {
    margin: 16,
    marginTop: 32,
    backgroundColor: '#333',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 40, // Extra Abstand am Ende der ScrollView
  },
  logoutButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '500',
  },
});