import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { supabase } from '../lib/supabase';
import { useTheme } from '../lib/SettingsContext';
import { fonts } from '../lib/theme';
import { useProfile } from '../hooks/useProfile';

export const AccountScreen = () => {
  const navigation = useNavigation();
  const theme = useTheme();
  const { profile, updateUsername } = useProfile();

  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const changeUsername = async () => {
    const trimmed = newUsername.trim();
    if (!trimmed) return;
    if (trimmed.length < 3) {
      Alert.alert('Fehler', 'Der Benutzername muss mindestens 3 Zeichen lang sein.');
      return;
    }
    setSaving(true);
    try {
      await updateUsername(trimmed);
      Alert.alert('Erfolg', 'Dein Benutzername wurde geändert.');
      setNewUsername('');
    } catch (err: any) {
      if (err.code === '23505') {
        Alert.alert('Fehler', 'Dieser Benutzername ist bereits vergeben.');
      } else {
        Alert.alert('Fehler', err.message ?? 'Benutzername konnte nicht geändert werden.');
      }
    } finally {
      setSaving(false);
    }
  };

  const changeEmail = async () => {
    if (!newEmail.trim()) return;
    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ email: newEmail.trim() });
      if (error) throw error;
      Alert.alert('Bestätigung nötig', 'Bitte bestätige deine neue E-Mail-Adresse über den Link in deinem Postfach.');
      setNewEmail('');
    } catch (err: any) {
      Alert.alert('Fehler', err.message ?? 'E-Mail konnte nicht geändert werden.');
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    if (!newPassword) return;
    if (newPassword !== confirmPassword) {
      Alert.alert('Fehler', 'Die Passwörter stimmen nicht überein.');
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert('Fehler', 'Das Passwort muss mindestens 6 Zeichen lang sein.');
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      Alert.alert('Erfolg', 'Dein Passwort wurde geändert.');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      Alert.alert('Fehler', err.message ?? 'Passwort konnte nicht geändert werden.');
    } finally {
      setSaving(false);
    }
  };

  const deleteAccount = () => {
    Alert.alert(
      'Account löschen',
      'Alle deine Daten werden dauerhaft gelöscht. Diese Aktion kann nicht rückgängig gemacht werden.',
      [
        { text: 'Abbrechen', style: 'cancel' },
        {
          text: 'Endgültig löschen',
          style: 'destructive',
          onPress: async () => {
            try {
              await supabase.rpc('delete_own_account');
              await supabase.auth.signOut();
            } catch (err: any) {
              Alert.alert('Fehler', err.message ?? 'Account konnte nicht gelöscht werden.');
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={[styles.back, { color: theme.text }]}>←</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Account verwalten</Text>
        <View style={{ width: 32 }} />
      </View>

      {saving && (
        <View style={styles.savingRow}>
          <ActivityIndicator size="small" color={theme.subtext} />
        </View>
      )}

      {/* Benutzername ändern */}
      <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Benutzername ändern</Text>
      <View style={[styles.section, { backgroundColor: theme.card }]}>
        <TextInput
          style={[styles.input, { borderColor: theme.border, color: theme.text }]}
          placeholder={profile?.username ? `Aktuell: ${profile.username}` : 'Neuer Benutzername'}
          placeholderTextColor={theme.subtext}
          value={newUsername}
          onChangeText={setNewUsername}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TouchableOpacity
          style={[styles.button, { backgroundColor: theme.accent }]}
          onPress={changeUsername}
          disabled={saving || !newUsername.trim()}
        >
          <Text style={[styles.buttonText, { color: theme.bg }]}>Benutzername ändern</Text>
        </TouchableOpacity>
      </View>

      {/* E-Mail ändern */}
      <Text style={[styles.sectionTitle, { color: theme.subtext }]}>E-Mail ändern</Text>
      <View style={[styles.section, { backgroundColor: theme.card }]}>
        <TextInput
          style={[styles.input, { borderColor: theme.border, color: theme.text }]}
          placeholder="Neue E-Mail-Adresse"
          placeholderTextColor={theme.subtext}
          value={newEmail}
          onChangeText={setNewEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <TouchableOpacity
          style={[styles.button, { backgroundColor: theme.accent }]}
          onPress={changeEmail}
          disabled={saving || !newEmail.trim()}
        >
          <Text style={[styles.buttonText, { color: theme.bg }]}>E-Mail ändern</Text>
        </TouchableOpacity>
      </View>

      {/* Passwort ändern */}
      <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Passwort ändern</Text>
      <View style={[styles.section, { backgroundColor: theme.card }]}>
        <TextInput
          style={[styles.input, { borderColor: theme.border, color: theme.text }]}
          placeholder="Neues Passwort"
          placeholderTextColor={theme.subtext}
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry
        />
        <TextInput
          style={[styles.input, { borderColor: theme.border, color: theme.text }]}
          placeholder="Passwort bestätigen"
          placeholderTextColor={theme.subtext}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
        />
        <TouchableOpacity
          style={[styles.button, { backgroundColor: theme.accent }]}
          onPress={changePassword}
          disabled={saving || !newPassword}
        >
          <Text style={[styles.buttonText, { color: theme.bg }]}>Passwort ändern</Text>
        </TouchableOpacity>
      </View>

      {/* Gefahrenzone */}
      <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Gefahrenzone</Text>
      <View style={[styles.section, { backgroundColor: theme.card }]}>
        <TouchableOpacity style={styles.deleteButton} onPress={deleteAccount}>
          <Text style={styles.deleteButtonText}>Account dauerhaft löschen</Text>
        </TouchableOpacity>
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
  headerTitle: { fontFamily: fonts.bodyMedium, fontSize: 17 },
  savingRow: { alignItems: 'center', paddingVertical: 8 },
  sectionTitle: {
    fontFamily: fonts.label,
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: 16,
    marginTop: 24,
    marginBottom: 6,
  },
  section: { borderRadius: 12, marginHorizontal: 16, padding: 12, overflow: 'hidden' },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    fontFamily: fonts.body,
    fontSize: 15,
    marginBottom: 8,
  },
  button: {
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 4,
  },
  buttonText: { fontFamily: fonts.bodyMedium, fontSize: 15 },
  deleteButton: {
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e24b4a',
    borderRadius: 8,
  },
  deleteButtonText: { fontFamily: fonts.bodyMedium, fontSize: 15, color: '#e24b4a' },
});
