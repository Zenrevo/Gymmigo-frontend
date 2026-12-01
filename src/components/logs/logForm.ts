import type { LogKind, NewLog } from '../../api/memberHomeTypes';

/** Choices shown as chips (values match the API). */
export const MEAL_TYPES = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snack' },
] as const;
export const WORKOUT_TYPES = [
  { value: 'strength', label: 'Strength' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'hiit', label: 'HIIT' },
  { value: 'yoga', label: 'Yoga' },
  { value: 'sports', label: 'Sports' },
  { value: 'other', label: 'Other' },
] as const;
export const PLACES = [
  { value: 'home', label: 'Home' },
  { value: 'other_gym', label: 'Another gym' },
  { value: 'outdoor', label: 'Outdoors' },
] as const;
export const INTENSITIES = [
  { value: 'easy', label: 'Easy' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'hard', label: 'Hard' },
] as const;
export const ACTIVITY_TYPES = [
  { value: 'walk', label: 'Walk' },
  { value: 'run', label: 'Run' },
  { value: 'cycle', label: 'Cycle' },
  { value: 'swim', label: 'Swim' },
  { value: 'sport', label: 'Sport' },
  { value: 'yoga', label: 'Yoga' },
  { value: 'dance', label: 'Dance' },
  { value: 'other', label: 'Other' },
] as const;

export type LogForm = {
  mealType: string;
  items: string;
  kcal: string;
  protein: string;
  type: string;
  minutes: string;
  intensity: string;
  where: string;
  distance: string;
  note: string;
};

export const emptyForm = (kind: LogKind): LogForm => ({
  mealType: guessMeal(new Date().getHours()),
  items: '',
  kcal: '',
  protein: '',
  type: kind === 'activity' ? 'walk' : 'strength',
  minutes: kind === 'activity' ? '30' : '45',
  intensity: 'moderate',
  where: 'home',
  distance: '',
  note: '',
});

/** The meal you're most likely logging at this hour. */
export function guessMeal(hour: number): string {
  if (hour < 11) return 'breakfast';
  if (hour < 16) return 'lunch';
  if (hour < 19) return 'snack';
  return 'dinner';
}

const num = (s: string) => {
  const n = Number(s.replace(',', '.').trim());
  return s.trim() && Number.isFinite(n) ? n : undefined;
};

/** Form → API body, or an error in plain words. */
export function toNewLog(kind: LogKind, f: LogForm, date?: string): { body?: NewLog; error?: string } {
  const base = { kind, ...(date ? { date } : {}) };
  if (kind === 'meal') {
    if (!f.items.trim()) return { error: 'Say what you ate.' };
    const kcal = num(f.kcal);
    const protein = num(f.protein);
    if (f.kcal.trim() && (kcal === undefined || kcal < 0 || kcal > 5000)) return { error: 'Calories should be between 0 and 5000.' };
    if (f.protein.trim() && (protein === undefined || protein < 0 || protein > 400)) return { error: 'Protein should be between 0 and 400 g.' };
    return { body: { ...base, meal_type: f.mealType as NewLog['meal_type'], items: f.items.trim(), kcal, protein_g: protein } };
  }
  const minutes = num(f.minutes);
  if (!minutes || minutes < 1 || minutes > 600) return { error: 'Enter how many minutes (1–600).' };
  const title = f.note.trim() || undefined;
  if (kind === 'workout') {
    return { body: { ...base, type: f.type, minutes: Math.round(minutes), intensity: f.intensity as NewLog['intensity'], where: f.where as NewLog['where'], title } };
  }
  const distance = num(f.distance);
  if (f.distance.trim() && (distance === undefined || distance < 0 || distance > 300)) return { error: 'Distance should be between 0 and 300 km.' };
  return { body: { ...base, type: f.type, minutes: Math.round(minutes), distance_km: distance, title } };
}
