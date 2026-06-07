import { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { useTheme } from '../lib/SettingsContext';
import { fonts } from '../lib/theme';

export const ResetPasswordScreen = () => {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pwPeeking, setPwPeeking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const peekTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const theme = useTheme();

  const handlePasswordChange = (text: string) => {
    const isAdding = text.length > password.length;
    setPassword(text);
    if (!showPassword && isAdding) {
      if (peekTimer.current) clearTimeout(peekTimer.current);
      setPwPeeking(true);
      peekTimer.current = setTimeout(() => setPwPeeking(false), 700);
    }
  };

  const handleReset = async () => {
    if (password.length < 8) {
      setError('Das Passwort muss mindestens 8 Zeichen lang sein.');
      return;
    }
    if (password !== confirm) {
      setError('Die Passwörter stimmen nicht überein.');
      return;
    }
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      setError(error.message);
    } else {
      setDone(true);
      // onAuthStateChange (USER_UPDATED) navigiert automatisch zur App
    }
  };

  if (done) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: theme.bg }]}>
        <Text style={[styles.title, { color: theme.text }]}>Passwort gespeichert</Text>
        <Text style={[styles.subtitle, { color: theme.subtext }]}>
          Du wirst automatisch eingeloggt…
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <Text style={[styles.title, { color: theme.text }]}>Neues Passwort</Text>
      <Text style={[styles.subtitle, { color: theme.subtext }]}>
        Wähle ein neues Passwort für dein Konto.
      </Text>

      <View style={[styles.passwordWrapper, { borderColor: theme.border, backgroundColor: theme.card }]}>
        <TextInput
          style={[styles.passwordInput, { color: theme.text }]}
          placeholder="Neues Passwort (min. 8 Zeichen)"
          placeholderTextColor={theme.subtext}
          value={password}
          onChangeText={handlePasswordChange}
          secureTextEntry={!showPassword && !pwPeeking}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
        />
        <TouchableOpacity
          style={styles.eyeBtn}
          onPress={() => setShowPassword(v => !v)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name={showPassword ? 'eye' : 'eye-off-outline'} size={20} color={theme.subtext} />
        </TouchableOpacity>
      </View>

      <TextInput
        style={[styles.input, { borderColor: theme.border, color: theme.text, backgroundColor: theme.card }]}
        placeholder="Passwort bestätigen"
        placeholderTextColor={theme.subtext}
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry={!showPassword}
        autoCapitalize="none"
        autoCorrect={false}
      />

      {error && <Text style={styles.errorText}>{error}</Text>}

      <TouchableOpacity
        style={[styles.button, { backgroundColor: theme.accent, opacity: loading ? 0.6 : 1 }]}
        onPress={handleReset}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color={theme.bg} />
        ) : (
          <Text style={[styles.buttonText, { color: theme.bg }]}>Passwort speichern</Text>
        )}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 100,
    paddingBottom: 24,
    justifyContent: 'flex-start',
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 0,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 28,
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 15,
    marginBottom: 36,
    lineHeight: 22,
  },
  passwordWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    marginBottom: 16,
  },
  passwordInput: {
    flex: 1,
    padding: 12,
    fontFamily: fonts.body,
    fontSize: 16,
  },
  eyeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontFamily: fonts.body,
    fontSize: 16,
    marginBottom: 16,
  },
  errorText: {
    fontFamily: fonts.body,
    color: '#e24b4a',
    fontSize: 14,
    marginBottom: 16,
  },
  button: {
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 16,
  },
});
