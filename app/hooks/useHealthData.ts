import { HealthDataResult } from './healthDataTypes';

// Fallback für Plattformen ohne Health-Anbindung (z.B. Web). iOS/Android laden automatisch
// useHealthData.ios.ts / useHealthData.android.ts über Metros Plattform-Auflösung.
export const useHealthData = (): HealthDataResult => ({
  isAvailable: false,
  hasPermission: false,
  requesting: false,
  requestPermission: async () => false,
  disconnect: async () => {},
  todayActiveCalories: null,
  todaySteps: null,
  exertionLevel: null,
  refresh: async () => {},
});
