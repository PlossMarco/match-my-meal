import { useState, useCallback, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  isHealthDataAvailable,
  requestAuthorization,
  queryStatisticsForQuantity,
} from '@kingstinct/react-native-healthkit';
import { classifyExertion } from '../lib/exertionSuggestions';
import { HealthDataResult } from './healthDataTypes';

const CONNECTED_KEY = '@health_connected';
const READ_TYPES = ['HKQuantityTypeIdentifierActiveEnergyBurned', 'HKQuantityTypeIdentifierStepCount'] as const;

export const useHealthData = (): HealthDataResult => {
  const [hasPermission, setHasPermission] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [todayActiveCalories, setTodayActiveCalories] = useState<number | null>(null);
  const [todaySteps, setTodaySteps] = useState<number | null>(null);

  const isAvailable = isHealthDataAvailable();

  const loadToday = useCallback(async () => {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dateFilter = { date: { startDate: startOfDay, endDate: now } };

    const [caloriesStats, stepsStats] = await Promise.all([
      queryStatisticsForQuantity('HKQuantityTypeIdentifierActiveEnergyBurned', ['cumulativeSum'], {
        filter: dateFilter, unit: 'kcal',
      }),
      queryStatisticsForQuantity('HKQuantityTypeIdentifierStepCount', ['cumulativeSum'], {
        filter: dateFilter, unit: 'count',
      }),
    ]);

    setTodayActiveCalories(caloriesStats.sumQuantity?.quantity ?? null);
    setTodaySteps(stepsStats.sumQuantity?.quantity ?? null);
  }, []);

  // HealthKit erlaubt keine Abfrage, ob Lese-Zugriff gewährt wurde – wir merken uns
  // "verbunden" lokal und laden beim Start still nach, falls vorher schon erlaubt wurde.
  useEffect(() => {
    AsyncStorage.getItem(CONNECTED_KEY).then(value => {
      if (value === 'true' && isAvailable) {
        setHasPermission(true);
        loadToday().catch(err => console.error(err));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const requestPermission = useCallback(async () => {
    if (!isAvailable) return false;
    setRequesting(true);
    try {
      const granted = await requestAuthorization({ toRead: [...READ_TYPES] });
      setHasPermission(granted);
      if (granted) {
        await AsyncStorage.setItem(CONNECTED_KEY, 'true');
        await loadToday();
      }
      return granted;
    } catch (err) {
      console.error(err);
      return false;
    } finally {
      setRequesting(false);
    }
  }, [isAvailable, loadToday]);

  const refresh = useCallback(async () => {
    if (hasPermission) await loadToday();
  }, [hasPermission, loadToday]);

  // HealthKit-Berechtigungen können nicht programmatisch entzogen werden (Apple-Vorgabe) –
  // wir vergessen nur unsere lokale "verbunden"-Markierung und fragen die App nicht mehr ab.
  const disconnect = useCallback(async () => {
    await AsyncStorage.removeItem(CONNECTED_KEY);
    setHasPermission(false);
    setTodayActiveCalories(null);
    setTodaySteps(null);
  }, []);

  return {
    isAvailable,
    hasPermission,
    requesting,
    requestPermission,
    disconnect,
    todayActiveCalories,
    todaySteps,
    exertionLevel: classifyExertion(todayActiveCalories, todaySteps),
    refresh,
  };
};
