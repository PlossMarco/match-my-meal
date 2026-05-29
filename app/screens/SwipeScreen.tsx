import { View, Text, StyleSheet, Dimensions } from 'react-native';
import Swiper from 'react-native-deck-swiper';

const { height } = Dimensions.get('window');

const DUMMY_RECIPES = [
  { id: '1', title: 'Spaghetti Carbonara', prepTime: 20, vegan: false, vegetarian: false },
  { id: '2', title: 'Margherita Pizza', prepTime: 30, vegan: true, vegetarian: true },
  { id: '3', title: 'Chicken Curry', prepTime: 45, vegan: false, vegetarian: false },
  { id: '4', title: 'Caesar Salad', prepTime: 15, vegan: false, vegetarian: true },
  { id: '5', title: 'Beef Burger', prepTime: 25, vegan: false, vegetarian: false },
];

export const SwipeScreen = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.header}>Was kochst du heute?</Text>
      <Swiper
        cards={DUMMY_RECIPES}
        renderCard={(recipe) => (
          <View style={styles.card}>
            <View style={styles.imagePlaceholder}>
              <Text style={styles.emoji}>🍽️</Text>
            </View>
            <View style={styles.cardContent}>
              <Text style={styles.title}>{recipe.title}</Text>
              <View style={styles.tags}>
                <View style={styles.tag}>
                  <Text style={styles.tagText}>⏱ {recipe.prepTime} Min</Text>
                </View>
                {recipe.vegan && (
                  <View style={[styles.tag, styles.tagGreen]}>
                    <Text style={styles.tagText}>🌱 Vegan</Text>
                  </View>
                )}
                {recipe.vegetarian && !recipe.vegan && (
                  <View style={[styles.tag, styles.tagGreen]}>
                    <Text style={styles.tagText}>🥗 Vegetarisch</Text>
                  </View>
                )}
              </View>
            </View>
          </View>
        )}
        onSwipedRight={(index) => console.log('Liked:', DUMMY_RECIPES[index].title)}
        onSwipedLeft={(index) => console.log('Disliked:', DUMMY_RECIPES[index].title)}
        onSwipedAll={() => console.log('Alle Rezepte geswiped')}
        backgroundColor='transparent'
        stackSize={3}
        cardIndex={0}
        overlayLabels={{
          left: {
            title: '👎',
            style: {
              label: { fontSize: 60 },
              wrapper: {
                flexDirection: 'column',
                alignItems: 'flex-end',
                justifyContent: 'flex-start',
                marginTop: 20,
                marginLeft: -20,
              },
            },
          },
          right: {
            title: '👍',
            style: {
              label: { fontSize: 60 },
              wrapper: {
                flexDirection: 'column',
                alignItems: 'flex-start',
                justifyContent: 'flex-start',
                marginTop: 20,
                marginLeft: 20,
              },
            },
          },
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    fontSize: 22,
    fontWeight: '500',
    color: '#333',
    textAlign: 'center',
    marginTop: 60,
    marginBottom: 10,
  },
  card: {
    height: height * 0.65,
    borderRadius: 20,
    backgroundColor: 'white',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
    overflow: 'hidden',
  },
  imagePlaceholder: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 80,
  },
  cardContent: {
    padding: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: '500',
    color: '#333',
    marginBottom: 12,
  },
  tags: {
    flexDirection: 'row',
    gap: 8,
  },
  tag: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  tagGreen: {
    backgroundColor: '#e8f5e9',
  },
  tagText: {
    fontSize: 13,
    color: '#555',
  },
});