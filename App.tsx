import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SwipeScreen } from './app/screens/SwipeScreen';
import { FavoritesScreen } from './app/screens/FavoritesScreen';
import { ProfileScreen } from './app/screens/ProfileScreen';
import LoginScreen from './app/screens/LoginScreen';
import { useState, useEffect } from 'react';
import { supabase } from './app/lib/supabase';
import { PreferencesProvider } from './app/lib/PreferencesContext';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const TabNavigator = () => {
  return (
    <Tab.Navigator>
      <Tab.Screen name="Entdecken" component={SwipeScreen} />
      <Tab.Screen name="Favoriten" component={FavoritesScreen} />
      <Tab.Screen name="Profil" component={ProfileScreen} />
    </Tab.Navigator>
  );
};

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setIsLoggedIn(session !== null);
    });

    supabase.auth.onAuthStateChange((_event, session) => {
      setIsLoggedIn(session !== null);
    });
  }, []);

  return (
    <PreferencesProvider>
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          {isLoggedIn ? (
            <Stack.Screen name="Main" component={TabNavigator} />
          ) : (
            <Stack.Screen name="Login" component={LoginScreen} />
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </PreferencesProvider>
  );
}
