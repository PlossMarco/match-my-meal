import { View, Image, Text, StyleSheet } from 'react-native';
import { useSettings, useTheme } from '../lib/SettingsContext';
import { fonts } from '../lib/theme';

const SYMBOL      = require('../../assets/match-my-meal-symbol.png');
const SYMBOL_DARK = require('../../assets/match-my-meal-symbol-reverse.png');

export const LogoWatermark = () => {
  const { settings } = useSettings();
  const theme = useTheme();
  return (
    <View style={styles.container} pointerEvents="none">
      <Image
        source={settings.darkMode ? SYMBOL_DARK : SYMBOL}
        style={styles.image}
        resizeMode="contain"
      />
      <Text style={[styles.text, { color: theme.text }]}>{'Match\nMy\nMeal'}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.07,
  },
  image: {
    width: 180,
    height: 180,
  },
  text: {
    fontFamily: fonts.display,
    fontSize: 58,
    lineHeight: 60,
    textAlign: 'center',
    marginTop: 8,
  },
});
