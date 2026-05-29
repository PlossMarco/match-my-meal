import { View, Text, StyleSheet } from 'react-native';

export const FavoritesScreen = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Favoriten</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontSize: 24,
  },
});