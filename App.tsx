import React, { Component } from 'react';
import { Linking, View, Text, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SwipeScreen } from './app/screens/SwipeScreen';
import { FavoritesScreen } from './app/screens/FavoritesScreen';
import { ProfileScreen } from './app/screens/ProfileScreen';
import LoginScreen from './app/screens/LoginScreen';
import { useState, useEffect } from 'react';
import { useFonts } from 'expo-font';
import {
  CormorantGaramond_600SemiBold,
} from '@expo-google-fonts/cormorant-garamond';
import {
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
  InstrumentSans_700Bold,
} from '@expo-google-fonts/instrument-sans';
import { supabase } from './app/lib/supabase';
import { PreferencesProvider } from './app/lib/PreferencesContext';
import { initializePurchases } from './app/hooks/usePurchases';
import { PaywallScreen } from './app/screens/PaywallScreen';
import { RecipeDetailScreen } from './app/screens/RecipeDetailScreen';
import { CreateRecipeScreen } from './app/screens/CreateRecipeScreen';
import { MyRecipesScreen } from './app/screens/MyRecipesScreen';
import { EditRecipeScreen } from './app/screens/EditRecipeScreen';
import { RankingScreen } from './app/screens/RankingScreen';
import { DietPreferencesScreen } from './app/screens/DietPreferencesScreen';
import { HiddenRecipesScreen } from './app/screens/HiddenRecipesScreen';
import { LegalScreen } from './app/screens/LegalScreen';
import { AccountScreen } from './app/screens/AccountScreen';
import { CookingScreen } from './app/screens/CookingScreen';
import { GroupsScreen } from './app/screens/GroupsScreen';
import { GroupDetailScreen } from './app/screens/GroupDetailScreen';
import { GroupSwipeScreen } from './app/screens/GroupSwipeScreen';
import { GroupMatchesScreen } from './app/screens/GroupMatchesScreen';
import { GroupPreferencesScreen } from './app/screens/GroupPreferencesScreen';
import { ResetPasswordScreen } from './app/screens/ResetPasswordScreen';
import { ShoppingListScreen } from './app/screens/ShoppingListScreen';
import { PantryMatchesScreen } from './app/screens/PantryMatchesScreen';
import { SettingsProvider, useTheme } from './app/lib/SettingsContext';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Tab Navigator für die drei Haupt-Screens nach dem Login
const Tab = createBottomTabNavigator();

// Stack Navigator für die Login/App Trennung
const Stack = createNativeStackNavigator();

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error) {
    console.error('App crashed:', error);
  }

  resetError = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={{ flex: 1, backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <Text style={{ fontSize: 20, fontWeight: 'bold', marginBottom: 12, color: '#e24b4a' }}>
            Oops! Ein Fehler ist aufgetreten
          </Text>
          <ScrollView style={{ maxHeight: 200, marginBottom: 20 }}>
            <Text style={{ fontSize: 12, color: '#666', fontFamily: 'monospace' }}>
              {this.state.error?.message}
            </Text>
          </ScrollView>
          <TouchableOpacity
            style={{ backgroundColor: '#6F9D2E', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 }}
            onPress={this.resetError}
          >
            <Text style={{ color: '#fff', fontWeight: '600' }}>Neu starten</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return this.props.children;
  }
}

const TAB_ICONS: Record<string, [IoniconName, IoniconName]> = {
  Entdecken:      ['restaurant-outline',   'restaurant'],
  Favoriten:      ['heart-outline',        'heart'],
  Gruppen:        ['people-outline',       'people'],
  Ranking:        ['trophy-outline',       'trophy'],
  Einkaufsliste:  ['cart-outline',         'cart'],
  Erstellen:      ['add-circle-outline',   'add-circle'],
  'Meine Rezepte': ['book-outline',        'book'],
  Profil:         ['person-outline',       'person'],
};

const TabNavigator = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: false,
        tabBarIcon: ({ focused, color, size }) => {
          const [outline, filled] = TAB_ICONS[route.name] ?? ['ellipse-outline', 'ellipse'];
          return <Ionicons name={focused ? filled : outline} size={size} color={color} />;
        },
        tabBarStyle: {
          backgroundColor: theme.card,
          borderTopColor: theme.border,
          borderTopWidth: 1,
          elevation: 0,
          shadowOpacity: 0,
          height: 56 + insets.bottom,
          paddingBottom: insets.bottom,
        },
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.subtext,
        tabBarItemStyle: { paddingVertical: 6 },
      })}
    >
      <Tab.Screen name="Entdecken" component={SwipeScreen} />
      <Tab.Screen name="Favoriten" component={FavoritesScreen} />
      <Tab.Screen name="Gruppen" component={GroupsScreen} />
      <Tab.Screen name="Ranking" component={RankingScreen} />
      <Tab.Screen name="Einkaufsliste" component={ShoppingListScreen} />
      <Tab.Screen name="Erstellen" component={CreateRecipeScreen} />
      <Tab.Screen name="Meine Rezepte" component={MyRecipesScreen} />
      <Tab.Screen name="Profil" component={ProfileScreen} />
    </Tab.Navigator>
  );
};

export default function App() {
  const [fontsLoaded] = useFonts({
    CormorantGaramond_600SemiBold,
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_700Bold,
  });

  // Steuert ob Login Screen oder Tab Navigation angezeigt wird
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  useEffect(() => {
    initializePurchases();
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setIsLoggedIn(session !== null);
    });

    supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsResettingPassword(true);
      } else {
        setIsResettingPassword(false);
        setIsLoggedIn(session !== null);
      }
    });
  }, []);

  useEffect(() => {
    const handleUrl = async (url: string) => {
      const match = url.match(/[?&]code=([^&#]+)/);
      if (match) {
        await supabase.auth.exchangeCodeForSession(decodeURIComponent(match[1]));
      }
    };

    Linking.getInitialURL().then(url => { if (url) handleUrl(url); });
    const sub = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    return () => sub.remove();
  }, []);

  if (!fontsLoaded) return null;

  return (
    <ErrorBoundary>
      <SettingsProvider>
        <PreferencesProvider>
          <NavigationContainer>
            {/* headerShown: false versteckt den Standard Navigation Header */}
            <Stack.Navigator screenOptions={{ headerShown: false }}>
              {isResettingPassword ? (
                <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
              ) : isLoggedIn ? (
                <>
                  <Stack.Screen name="Main" component={TabNavigator} />
                  <Stack.Screen name="RecipeDetail" component={RecipeDetailScreen} />
                  <Stack.Screen name="CreateRecipe" component={CreateRecipeScreen} />
                  <Stack.Screen name="EditRecipe" component={EditRecipeScreen} />
                  <Stack.Screen name="DietPreferences" component={DietPreferencesScreen} />
                  <Stack.Screen name="HiddenRecipes" component={HiddenRecipesScreen} />
                  <Stack.Screen name="Account" component={AccountScreen} />
                  <Stack.Screen name="Legal" component={LegalScreen} />
                  <Stack.Screen name="Cooking" component={CookingScreen} />
                  <Stack.Screen name="PantryMatches" component={PantryMatchesScreen} />
                  <Stack.Screen name="GroupDetail" component={GroupDetailScreen} />
                  <Stack.Screen name="GroupSwipe" component={GroupSwipeScreen} />
                  <Stack.Screen name="GroupMatches" component={GroupMatchesScreen} />
                  <Stack.Screen name="GroupPreferences" component={GroupPreferencesScreen} />
                  <Stack.Screen name="Paywall" component={PaywallScreen} options={{ presentation: 'modal' }} />
                </>
              ) : (
                <Stack.Screen name="Login" component={LoginScreen} />
              )}
            </Stack.Navigator>
          </NavigationContainer>
        </PreferencesProvider>
      </SettingsProvider>
    </ErrorBoundary>
  );
}