import { useState, useCallback, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  initialize,
  requestPermission as requestHealthConnectPermission,
  aggregateRecord,
} from 'react-native-health-connect';
import { classifyExertion } from '../lib/exertionSuggestions';
import { HealthDataResult } from './healthDataTypes';

const CONNECTED_KEY = '@health_connected';

export const useHealthData = (): HealthDataResult => {
  const [isAvailable, setIsAvailable] = useState(true);
  const [hasPermission, setHasPermission] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [todayActiveCalories, setTodayActiveCalories] = useState<number | null>(null);
  const [todaySteps, setTodaySteps] = useState<number | null>(null);

  const loadToday = useCallback(async () => {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const timeRangeFilter = {
      operator: 'between' as const,
      startTime: startOfDay.toISOString(),
      endTime: now.toISOString(),
    };

    const [caloriesResult, stepsResult] = await Promise.all([
      aggregateRecord({ recordType: 'ActiveCaloriesBurned', timeRangeFilter }),
      aggregateRecord({ recordType: 'Steps', timeRangeFilter }),
    ]);

    setTodayActiveCalories(caloriesResult.ACTIVE_CALORIES_TOTAL?.inKilocalories ?? null);
    setTodaySteps(stepsResult.COUNT_TOTAL ?? null);
  }, []);

  useEffect(() => {
    const check = async () => {
      try {
        const initialized = await initialize();
        setIsAvailable(initialized);
        if (!initialized) return;
        const connected = await AsyncStorage.getItem(CONNECTED_KEY);
        if (connected === 'true') {
          setHasPermission(true);
          await loadToday();
        }
      } catch (err) {
        console.error(err);
        setIsAvailable(false);
      }
    };
    check();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const requestPermission = useCallback(async () => {
    setRequesting(true);
    try {
      const initialized = await initialize();
      setIsAvailable(initialized);
      if (!initialized) return false;

      const granted = await requestHealthConnectPermission([
        { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
        { accessType: 'read', recordType: 'Steps' },
      ]);
      const ok = granted.length > 0;
      setHasPermission(ok);
      if (ok) {
        await AsyncStorage.setItem(CONNECTED_KEY, 'true');
        await loadToday();
      }
      return ok;
    } catch (err) {
      console.error(err);
      return false;
    } finally {
      setRequesting(false);
    }
  }, [loadToday]);

  const refresh = useCallback(async () => {
    if (hasPermission) await loadToday();
  }, [hasPermission, loadToday]);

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
