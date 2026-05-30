import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { supabase } from '../lib/supabase';

const LoginScreen = ({ navigation }: any) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
const [isRegistering, setIsRegistering] = useState(false);
  const handleLogin = async () => {
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    console.log('Fehler:', error.message);
  } else {
    console.log('Erfolgreich eingeloggt!');
    navigation.navigate('Main');
  }
};

  return (
    <View style={styles.container}>
      <Text style={styles.title}>
  {isRegistering ? 'Registrieren' : 'Willkommen'}
</Text>
      <TextInput
  style={styles.input}
  placeholder="Email"
  value={email}
  onChangeText={setEmail}
  keyboardType="email-address"
  autoCapitalize="none"
/>
<TextInput
  style={styles.input}
  placeholder="Passwort"
  value={password}
  onChangeText={setPassword}
  secureTextEntry
/>
<TouchableOpacity style={styles.button} onPress={handleLogin}>
  <Text style={styles.buttonText}>
  {isRegistering ? 'Registrieren' : 'Einloggen'}
</Text>
</TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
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
    input: {
  borderWidth: 1,
  borderColor: '#ddd',
  borderRadius: 8,
  padding: 12,
  fontSize: 16,
  marginBottom: 16,
},
  container: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: '500',
    marginBottom: 32,
  },
});

export default LoginScreen;