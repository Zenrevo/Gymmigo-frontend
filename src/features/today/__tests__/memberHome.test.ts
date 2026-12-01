import { describe, expect, it, vi } from 'vitest';
import { emptyForm, guessMeal, toNewLog } from '../../../components/logs/logForm';
import { compactValue } from '../../../components/kit/compactValue';
import { cellDate } from '../../home/cellDate';
import { runAction } from '../../../components/migo/runAction';
import { logSheet, openTask, routeFor, setHandleY, todayUi } from '../today';
import type { TodayTask } from '../../../api/memberHome';

describe('log form (same rules as the app)', () => {
  it('meal: needs what you ate; numbers optional but checked', () => {
    const f = { ...emptyForm('meal'), mealType: 'lunch' };
    expect(toNewLog('meal', f).error).toBe('Say what you ate.');
    expect(toNewLog('meal', { ...f, items: ' Dal, rice ', kcal: '650', protein: '' }).body).toEqual({ kind: 'meal', meal_type: 'lunch', items: 'Dal, rice', kcal: 650, protein_g: undefined });
    expect(toNewLog('meal', { ...f, items: 'x', kcal: '99999' }).error).toMatch(/Calories/);
  });
  it('workout and activity: minutes required; a past day goes in the body', () => {
    const w = emptyForm('workout');
    expect(toNewLog('workout', { ...w, minutes: '' }).error).toMatch(/minutes/);
    expect(toNewLog('workout', { ...w, type: 'hiit', minutes: '30', where: 'outdoor', intensity: 'hard' }, '2026-12-01').body).toMatchObject({ kind: 'workout', date: '2026-12-01', minutes: 30 });
    expect(toNewLog('activity', { ...emptyForm('activity'), minutes: '40', distance: '3.2' }).body).toMatchObject({ kind: 'activity', type: 'walk', distance_km: 3.2 });
  });
  it('guesses the meal from the hour', () => {
    expect([8, 13, 17, 21].map(guessMeal)).toEqual(['breakfast', 'lunch', 'snack', 'dinner']);
  });
});

describe('charts and grind map', () => {
  it('compacts big numbers so they fit above a bar', () => {
    expect([3640, 128000, 2_500_000, 42, 7.25].map(compactValue)).toEqual(['3.6k', '128k', '2.5M', '42', '7.3']);
  });
  it('gives each grind-map cell a date (own date first, else counted back from today)', () => {
    const today = new Date(2026, 11, 1);
    expect(cellDate([{ date: '2026-11-20T00:00:00' }], 0, today)).toBe('2026-11-20');
    expect(cellDate([{}, {}, {}], 0, today)).toBe('2026-11-29');
    expect(cellDate([{}, {}, {}], 2, today)).toBe('2026-12-01');
  });
});

describe('where tasks and Migo buttons go on the website', () => {
  const task = (screen: string, params: Record<string, string> = {}): TodayTask => ({ id: 't1', kind: 'x', title: 'T', action: { screen, params } }) as unknown as TodayTask;

  it('maps app screens to web routes', () => {
    expect(routeFor('CheckInScanner')).toBe('/app/dashboard?scan=1');
    expect(routeFor('GymProfile', { gymId: 'g 1' })).toBe('/app/gyms/g%201');
    expect(routeFor('TrainerBook', { trainerId: 't1', pkgId: 'p1' })).toBe('/app/trainers/t1?book=1&pkg=p1');
    expect(routeFor('DayDetail')).toBeNull();
    expect(routeFor('Nope')).toBeNull();
  });

  it('a "Log" task opens the log sheet; others navigate; unknown ones do nothing', () => {
    const nav = vi.fn();
    expect(openTask(nav, task('Log', { kind: 'workout' }))).toBe(true);
    expect(logSheet.get()).toMatchObject({ open: true, kind: 'workout' });
    expect(openTask(nav, task('GymAnalytics'))).toBe(true);
    expect(nav).toHaveBeenCalledWith('/app/my-analytics');
    expect(openTask(nav, task('Unknown'))).toBe(false);
  });

  it('Migo buttons: log opens the sheet prefilled, calendar talks back to Migo, pages navigate', () => {
    const deps = { navigate: vi.fn(), openLog: vi.fn(), say: vi.fn() };
    runAction({ type: 'log_meal', label: 'Log it', params: { meal_type: 'lunch', items: 'Dal', kcal: 500, protein_g: 20 } }, deps);
    expect(deps.openLog).toHaveBeenCalledWith('meal', undefined, { mealType: 'lunch', items: 'Dal', kcal: '500', protein: '20' });
    runAction({ type: 'add_to_calendar', label: 'Add' }, deps);
    expect(deps.say).toHaveBeenCalledWith('Yes, add this plan to my calendar.');
    runAction({ type: 'book_trainer', label: 'Book', params: { trainer_id: 'tr', package_id: 'pk' } }, deps);
    expect(deps.navigate).toHaveBeenLastCalledWith('/app/trainers/tr?book=1&pkg=pk');
    runAction({ type: 'open_day', label: 'Day', params: { day: '2026-11-30' } }, deps);
    expect(deps.navigate).toHaveBeenLastCalledWith('/app/day/2026-11-30');
    expect(runAction({ type: 'open_gym', label: 'Gym' }, deps)).toBe(false);
    expect(runAction({ type: 'mystery', label: '?' }, deps)).toBe(false);
  });

  it('keeps the Today tab on screen when dragged', () => {
    setHandleY(2);
    expect(todayUi.get().handleY).toBe(0.8);
    setHandleY(-1);
    expect(todayUi.get().handleY).toBe(0.12);
  });
});
