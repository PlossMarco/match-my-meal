import { ExertionLevel } from '../lib/exertionSuggestions';

export interface HealthDataResult {
  isAvailable: boolean;
  hasPermission: boolean;
  requesting: boolean;
  requestPermission: () => Promise<boolean>;
  disconnect: () => Promise<void>;
  todayActiveCalories: number | null;
  todaySteps: number | null;
  exertionLevel: ExertionLevel | null;
  refresh: () => Promise<void>;
}
