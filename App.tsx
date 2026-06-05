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
import { RecipeDetailScreen } from './app/screens/RecipeDetailScreen';
import { CreateRecipeScreen } from './app/screens/CreateRecipeScreen';
import { MyRecipesScreen } from './app/screens/MyRecipesScreen';
import { EditRecipeScreen } from './app/screens/EditRecipeScreen';
import { RankingScreen } from './app/screens/RankingScreen';

// Tab Navigator für die drei Haupt-Screens nach dem Login
const Tab = createBottomTabNavigator();

// Stack Navigator für die Login/App Trennung
const Stack = createNativeStackNavigator();

// Separate Komponente für die Tab Navigation
// Wird als einzelner Screen im Stack Navigator registriert
const TabNavigator = () => {
  return (
    <Tab.Navigator>
      <Tab.Screen name="Entdecken" component={SwipeScreen} />
      <Tab.Screen name="Favoriten" component={FavoritesScreen} />
      <Tab.Screen name="Ranking" component={RankingScreen} />
      <Tab.Screen name="Erstellen" component={CreateRecipeScreen} />
      <Tab.Screen name="Meine Rezepte" component={MyRecipesScreen} />
      <Tab.Screen name="Profil" component={ProfileScreen} />
    </Tab.Navigator>
  );
};

export default function App() {
  // Steuert ob Login Screen oder Tab Navigation angezeigt wird
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    // Beim Start prüfen ob noch eine aktive Session vorhanden ist
    // Ermöglicht automatisches Einloggen nach App-Neustart
    supabase.auth.getSession().then(({ data: { session } }) => {
      setIsLoggedIn(session !== null);
    });

    // Auf Auth Änderungen hören – Login, Logout, Token Refresh
    // Wird aufgerufen wenn sich der Auth State ändert
    supabase.auth.onAuthStateChange((_event, session) => {
      setIsLoggedIn(session !== null);
    });
  }, []); // Leeres Array = nur einmal beim App Start ausführen

  return (
    // PreferencesProvider wrapping die gesamte App
    // Macht Präferenzen und ausgeblendete Rezepte global verfügbar
    <PreferencesProvider>
      <NavigationContainer>
        {/* headerShown: false versteckt den Standard Navigation Header */}
        <Stack.Navigator screenOptions={{ headerShown: false }}>
  {isLoggedIn ? (
    <>
      <Stack.Screen name="Main" component={TabNavigator} />
      <Stack.Screen name="RecipeDetail" component={RecipeDetailScreen} />
      <Stack.Screen name="CreateRecipe" component={CreateRecipeScreen} />
      <Stack.Screen name="EditRecipe" component={EditRecipeScreen} />
    </>
  ) : (
    <Stack.Screen name="Login" component={LoginScreen} />
  )}
</Stack.Navigator>
      </NavigationContainer>
    </PreferencesProvider>
  );
}