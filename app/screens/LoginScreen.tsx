import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { useTheme, useSettings } from '../lib/SettingsContext';
import { fonts } from '../lib/theme';

const LOGO         = require('../../assets/logo.png');
const LOGO_REVERSE = require('../../assets/match-my-meal-symbol-reverse.png');

const LoginScreen = (_props: any) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showPassword, setShowPassword] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);

  const theme = useTheme();
  const { settings } = useSettings();

  const handleLogin = async () => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError(error.message);
    } else {
      setError(null);
    }
  };

  const handleRegister = async () => {
    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      setError('Bitte wähle einen Benutzernamen.');
      return;
    }
    if (trimmedUsername.length < 3) {
      setError('Der Benutzername muss mindestens 3 Zeichen lang sein.');
      return;
    }
    if (password.length < 8) {
      setError('Das Passwort muss mindestens 8 Zeichen lang sein.');
      return;
    }

    const { data, error: signUpError } = await supabase.auth.signUp({ email, password });
    if (signUpError) {
      setError(signUpError.message);
      return;
    }

    const userId = data.user?.id;
    if (userId) {
      const { error: profileError } = await supabase
        .from('profiles')
        .insert({ id: userId, username: trimmedUsername });

      if (profileError) {
        if (profileError.code === '23505') {
          setError('Dieser Benutzername ist bereits vergeben.');
        } else {
          setError(profileError.message);
        }
        await supabase.auth.signOut();
        return;
      }
    }

    setError(null);
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setError('Bitte zuerst die Email-Adresse eingeben.');
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: 'matchmymeal://reset-password',
    });
    if (error) {
      setError(error.message);
    } else {
      setForgotSent(true);
      setError(null);
    }
  };

  const switchMode = () => {
    setIsRegistering(v => !v);
    setError(null);
    setUsername('');
    setForgotSent(false);
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>

      {settings.darkMode ? (
        <View style={styles.logoDark}>
          <Image source={LOGO_REVERSE} style={styles.logoSymbol} resizeMode="contain" />
          <Text style={[styles.logo, { color: theme.text }]}>Match My Meal</Text>
        </View>
      ) : (
        <Image source={LOGO} style={styles.logoImage} resizeMode="contain" />
      )}
      <Text style={[styles.tagline, { color: theme.subtext }]}>
        {isRegistering ? 'Konto erstellen' : 'Willkommen zurück'}
      </Text>

      {isRegistering && (
        <TextInput
          style={[styles.input, { borderColor: theme.border, color: theme.text, backgroundColor: theme.card }]}
          placeholder="Benutzername"
          placeholderTextColor={theme.subtext}
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
        />
      )}

      <TextInput
        style={[styles.input, { borderColor: theme.border, color: theme.text, backgroundColor: theme.card }]}
        placeholder="Email"
        placeholderTextColor={theme.subtext}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
      />

      {/* Passwort-Feld mit Peek & Toggle */}
      <View style={[
        styles.passwordWrapper,
        { borderColor: theme.border, backgroundColor: theme.card },
        isRegistering && styles.passwordWrapperBottom,
      ]}>
        <TextInput
          style={[styles.passwordInput, { color: theme.text }]}
          placeholder="Passwort"
          placeholderTextColor={theme.subtext}
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TouchableOpacity
          style={styles.eyeBtn}
          onPress={() => setShowPassword(v => !v)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name={showPassword ? 'eye' : 'eye-off-outline'} size={20} color={theme.subtext} />
        </TouchableOpacity>
      </View>

      {/* Passwort vergessen (nur Login-Modus) */}
      {!isRegistering && (
        forgotSent ? (
          <Text style={[styles.forgotSent, { color: theme.accent }]}>
            ✓ Link gesendet – prüfe deine Emails
          </Text>
        ) : (
          <TouchableOpacity onPress={handleForgotPassword} style={styles.forgotBtn}>
            <Text style={[styles.forgotText, { color: theme.subtext }]}>Passwort vergessen?</Text>
          </TouchableOpacity>
        )
      )}

      {error && <Text style={styles.errorText}>{error}</Text>}

      <TouchableOpacity
        style={[styles.button, { backgroundColor: theme.accent }]}
        onPress={isRegistering ? handleRegister : handleLogin}
      >
        <Text style={[styles.buttonText, { color: theme.bg }]}>
          {isRegistering ? 'Registrieren' : 'Einloggen'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.switchButton} onPress={switchMode}>
        <Text style={[styles.switchButtonText, { color: theme.subtext }]}>
          {isRegistering ? 'Bereits registriert? Einloggen' : 'Noch kein Konto? Registrieren'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 80,
    paddingBottom: 24,
    justifyContent: 'flex-start',
    overflow: 'hidden',
  },
  logo: {
    fontFamily: fonts.display,
    fontSize: 38,
    marginBottom: 6,
  },
  logoImage: {
    width: 260,
    height: 136,
    alignSelf: 'center',
    marginBottom: 20,
  },
  logoDark: {
    alignItems: 'center',
    marginBottom: 12,
  },
  logoSymbol: {
    width: 64,
    height: 64,
    marginBottom: 8,
  },
  tagline: {
    fontFamily: fonts.body,
    fontSize: 15,
    marginBottom: 36,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontFamily: fonts.body,
    fontSize: 16,
    marginBottom: 16,
  },
  passwordWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    marginBottom: 6,
  },
  passwordWrapperBottom: {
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
  forgotBtn: {
    alignSelf: 'flex-end',
    marginBottom: 16,
    paddingVertical: 2,
  },
  forgotText: {
    fontFamily: fonts.body,
    fontSize: 13,
  },
  forgotSent: {
    fontFamily: fonts.body,
    fontSize: 13,
    alignSelf: 'flex-end',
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
  switchButton: {
    marginTop: 16,
    alignItems: 'center',
  },
  switchButtonText: {
    fontFamily: fonts.body,
    fontSize: 14,
  },
});

export default LoginScreen;
