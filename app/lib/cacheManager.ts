import AsyncStorage from '@react-native-async-storage/async-storage';

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const CACHE_KEYS = {
  RANKING: '@cache_ranking',
  USER_RANKING: '@cache_user_ranking',
  RECIPES: '@cache_recipes',
};

const CACHE_TTL = {
  RANKING: 1000 * 60 * 30,        // 30 Minuten
  USER_RANKING: 1000 * 60 * 30,   // 30 Minuten
  RECIPES: 1000 * 60 * 60,        // 1 Stunde
};

export const cacheManager = {
  async setRanking(data: any[]) {
    try {
      await AsyncStorage.setItem(
        CACHE_KEYS.RANKING,
        JSON.stringify({ data, timestamp: Date.now() })
      );
    } catch (err) {
      console.error('Cache setRanking error:', err);
    }
  },

  async getRanking(): Promise<any[] | null> {
    try {
      const cached = await AsyncStorage.getItem(CACHE_KEYS.RANKING);
      if (!cached) return null;

      const entry: CacheEntry<any[]> = JSON.parse(cached);
      const isExpired = Date.now() - entry.timestamp > CACHE_TTL.RANKING;

      return isExpired ? null : entry.data;
    } catch (err) {
      console.error('Cache getRanking error:', err);
      return null;
    }
  },

  async setUserRanking(data: any[]) {
    try {
      await AsyncStorage.setItem(
        CACHE_KEYS.USER_RANKING,
        JSON.stringify({ data, timestamp: Date.now() })
      );
    } catch (err) {
      console.error('Cache setUserRanking error:', err);
    }
  },

  async getUserRanking(): Promise<any[] | null> {
    try {
      const cached = await AsyncStorage.getItem(CACHE_KEYS.USER_RANKING);
      if (!cached) return null;

      const entry: CacheEntry<any[]> = JSON.parse(cached);
      const isExpired = Date.now() - entry.timestamp > CACHE_TTL.USER_RANKING;

      return isExpired ? null : entry.data;
    } catch (err) {
      console.error('Cache getUserRanking error:', err);
      return null;
    }
  },

  async clearAll() {
    try {
      await AsyncStorage.multiRemove(Object.values(CACHE_KEYS));
    } catch (err) {
      console.error('Cache clearAll error:', err);
    }
  },
};
