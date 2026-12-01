import type { MigoAction } from '../../api/ai';
import type { LogKind } from '../../api/memberHome';
import { routeFor, type LogPrefill } from '../../features/today/today';

const str = (v: unknown) => (v === undefined || v === null ? undefined : String(v));

export type Deps = { navigate: (to: string) => void; openLog: (kind: LogKind, date?: string, prefill?: LogPrefill) => void; say: (text: string) => void };

/** What a Migo button does on the website. Same actions as the app, mapped to web routes. */
export function runAction(a: MigoAction, deps: Deps): boolean {
  const p = a.params ?? {};
  const go = (screen: string, params: Record<string, string | undefined> = {}) => {
    const to = routeFor(screen, params);
    if (!to) return false;
    deps.navigate(to);
    return true;
  };
  switch (a.type) {
    case 'open_gym':
    case 'renew':
      return p.gym_id ? go('GymProfile', { gymId: str(p.gym_id) }) : false;
    case 'pay_dues':
      return go('GymJourney');
    case 'open_trainer':
      return p.trainer_id ? go('TrainerProfile', { trainerId: str(p.trainer_id) }) : false;
    case 'book_trainer':
      return p.trainer_id ? go('TrainerBook', { trainerId: str(p.trainer_id), pkgId: str(p.package_id) }) : false;
    case 'log_meal':
      deps.openLog('meal', undefined, { mealType: str(p.meal_type), items: str(p.items), kcal: str(p.kcal), protein: str(p.protein_g) });
      return true;
    case 'log_workout':
      deps.openLog('workout', undefined, { type: str(p.workout_type), minutes: str(p.minutes), where: str(p.where) });
      return true;
    case 'log_activity':
      deps.openLog('activity', undefined, { type: str(p.workout_type), minutes: str(p.minutes) });
      return true;
    case 'start_plan':
    case 'build_plan':
      return go('MigoToday');
    case 'add_to_calendar':
      deps.say('Yes, add this plan to my calendar.');
      return true;
    case 'open_day':
      return p.day ? go('DayDetail', { date: str(p.day) }) : false;
    case 'open_analytics':
      return go('GymAnalytics');
    case 'check_in':
      return go('CheckInScanner');
    case 'open_coins':
      return go('Coins');
    default:
      return false;
  }
}

