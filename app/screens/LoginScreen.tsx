import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { supabase } from '../lib/supabase';

// navigation Prop wird von React Navigation automatisch übergeben
// 'any' Typ hier akzeptabel da wir navigation.navigate nicht mehr nutzen
// Weiterleitung nach Login passiert automatisch über isLoggedIn State in App.tsx
const LoginScreen = ({ navigation }: any) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Steuert ob Login oder Registrierung angezeigt wird
  const [isRegistering, setIsRegistering] = useState(false);
  // Fehlermeldung von Supabase – null wenn kein Fehler
  const [error, setError] = useState<string | null>(null);

  // Einloggen mit Email und Passwort
  // Bei Erfolg wird App.tsx durch onAuthStateChange automatisch weitergeleitet
  const handleLogin = async () => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(error.message); // Fehlermeldung anzeigen
    } else {
      setError(null); // Fehlermeldung zurücksetzen
    }
  };

  // Neuen Account erstellen
  // Bei Erfolg wird App.tsx durch onAuthStateChange automatisch weitergeleitet
  const handleRegister = async () => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) {
      setError(error.message);
    } else {
      setError(null);
    }
  };

  return (
    <View style={styles.container}>
      {/* Titel wechselt je nach Modus */}
      <Text style={styles.title}>
        {isRegistering ? 'Registrieren' : 'Willkommen'}
      </Text>

      {/* Email Eingabe – keine Großschreibung, Email Tastatur */}
      <TextInput
        style={styles.input}
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
      />

      {/* Passwort Eingabe – versteckt durch secureTextEntry */}
      <TextInput
        style={styles.input}
        placeholder="Passwort"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />

      {/* Fehlermeldung – nur sichtbar wenn error nicht null */}
      {error && (
        <Text style={styles.errorText}>{error}</Text>
      )}

      {/* Haupt Button – ruft je nach Modus handleLogin oder handleRegister auf */}
      <TouchableOpacity
        style={styles.button}
        onPress={isRegistering ? handleRegister : handleLogin}
      >
        <Text style={styles.buttonText}>
          {isRegistering ? 'Registrieren' : 'Einloggen'}
        </Text>
      </TouchableOpacity>

      {/* Wechsel Button – togglet zwischen Login und Registrierung */}
      <TouchableOpacity
        style={styles.switchButton}
        onPress={() => setIsRegistering(!isRegistering)}
      >
        <Text style={styles.switchButtonText}>
          {isRegistering ? 'Bereits registriert? Einloggen' : 'Noch kein Konto? Registrieren'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    justifyContent: 'center', // Vertikal zentriert
  },
  title: {
    fontSize: 28,
    fontWeight: '500',
    marginBottom: 32,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 16,
  },
  errorText: {
    color: '#e24b4a', // Rot für Fehler
    fontSize: 14,
    marginBottom: 16,
  },
  button: {
    backgroundColor: '#333',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '500',
  },
  switchButton: {
    marginTop: 16,
    alignItems: 'center',
  },
  switchButtonText: {
    color: '#888',
    fontSize: 14,
  },
});

export default LoginScreen;