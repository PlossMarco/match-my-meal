import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export type VersionDisplay = 'best' | 'random' | 'all';

interface Settings {
  darkMode: boolean;
  pushNotifications: boolean;
  versionDisplay: VersionDisplay;
}

const DEFAULTS: Settings = { darkMode: false, pushNotifications: true, versionDisplay: 'best' };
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

// Farbpaletten für Light / Dark Mode
export const LIGHT = {
  bg: '#f5f5f5',
  card: '#ffffff',
  text: '#333333',
  subtext: '#888888',
  border: '#eeeeee',
  destructive: '#e24b4a',
  accent: '#333333',
};

export const DARK = {
  bg: '#111111',
  card: '#1e1e1e',
  text: '#f0f0f0',
  subtext: '#888888',
  border: '#2e2e2e',
  destructive: '#e24b4a',
  accent: '#f0f0f0',
};

export const useTheme = () => {
  const { settings } = useSettings();
  return settings.darkMode ? DARK : LIGHT;
};
