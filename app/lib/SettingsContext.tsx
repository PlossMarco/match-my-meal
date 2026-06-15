import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { colors } from './theme';

export type VersionDisplay = 'best' | 'random' | 'all';

interface Settings {
  darkMode: boolean;
  pushNotifications: boolean;
  versionDisplay: VersionDisplay;
  showMyRankingBadge: boolean;
}

const DEFAULTS: Settings = { darkMode: false, pushNotifications: true, versionDisplay: 'best', showMyRankingBadge: true };
const STORAGE_KEY = '@app_settings';

interface SettingsContextType {
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
}

const SettingsContext = createContext<SettingsContextType>({
  settings: DEFAULTS,
  updateSettings: () => {},
});

export const SettingsProvider = ({ children }: { children: ReactNode }) => {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then(raw => { if (raw) setSettings({ ...DEFAULTS, ...JSON.parse(raw) }); })
      .catch(() => {});
  }, []);

  const updateSettings = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  };

  return (
    <SettingsContext.Provider value={{ settings, updateSettings }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => useContext(SettingsContext);

// Farbpaletten für Light / Dark Mode – Werte aus app/lib/theme.ts
export const LIGHT = {
  bg:          colors.paper,      // #F6F6F1
  card:        colors.surface,    // #FFFFFF
  text:        colors.ink,        // #16170F
  subtext:     colors.sub,        // #7C7D71
  border:      colors.mist,       // #DEE0D4
  accent:      colors.matcha,     // #6F9D2E
  destructive: '#e24b4a',
};

export const DARK = {
  bg:          '#111111',
  card:        '#1e1e1e',
  text:        '#F0F0EC',
  subtext:     '#8A8A80',
  border:      '#2e2e2e',
  accent:      '#7FB83A',         // helles Matcha für dunkle Flächen
  destructive: '#e24b4a',
};

export const useTheme = () => {
  const { settings } = useSettings();
  return settings.darkMode ? DARK : LIGHT;
};
