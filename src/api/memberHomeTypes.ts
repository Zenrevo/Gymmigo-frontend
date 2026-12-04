/** Member home: training analytics and the daily "Today" tasks (/members/me/...). */

export type TaskAction = { screen: string; params?: Record<string, string> };

export type TodayTask = {
  id: string;
  kind: 'streak_risk' | 'renew' | 'dues' | 'migo_setup' | 'plan_build' | 'plan_start' | 'week_goal' | 'recovery' | 'protein' | string;
  title: string;
  body?: string | null;
  action: TaskAction;
  priority: number;
  status: 'open' | 'done' | 'dismissed' | 'resolved';
  source: 'rules' | 'migo' | string;
  date: string;
};

export type TodayTasks = {
  date: string;
  tasks: TodayTask[];
  done: TodayTask[];
  counts: { open: number; done: number; total: number };
};

export type AnalyticsRange = '7d' | '30d' | '90d';

export type MemberAnalytics = {
  range_days: number;
  from: string;
  to: string;
  totals: { sessions: number; minutes: number; kcal_estimated: number; active_days: number; avg_minutes: number };
  streak: { current: number; best: number };
  week: { active_days: number; target_days: number; left: number; kcal_estimated: number; sessions: number };
  weeks: { week_start: string; active_days: number; kcal: number; goal_met: boolean; current: boolean }[];
  daily: { date: string; sessions: number; kcal: number }[];
  mix: { kind: 'strength' | 'hiit' | 'cardio' | 'mobility' | 'other' | string; sessions: number }[];
  weekdays: { day: string; sessions: number }[];
  hours: { slot: string; sessions: number }[];
  best_days: string[];
  best_slot: string | null;
  by_gym: { gym_id: string; name: string; sessions: number; minutes: number; avg_minutes: number }[];
  weight_used_kg: number;
  weight_assumed: boolean;
  method: string;
  health: { days_synced: number; steps: number; avg_steps: number; active_kcal: number; avg_sleep_hours: number | null };
};

export type LogKind = 'meal' | 'workout' | 'activity';

export type MemberLog = {
  id: string;
  kind: LogKind;
  source: 'internal' | 'external';
  title: string;
  details: Record<string, string | number | null | undefined>;
  date: string;
  logged_at: string;
  coins: number;
  ref_type?: string | null;
  editable: boolean;
};

export type NewLog = {
  kind: LogKind;
  date?: string;
  title?: string;
  meal_type?: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  items?: string;
  kcal?: number;
  protein_g?: number;
  type?: string;
  minutes?: number;
  intensity?: 'easy' | 'moderate' | 'hard';
  where?: 'home' | 'other_gym' | 'outdoor';
  distance_km?: number;
};

export type CoinsSummary = {
  balance: number;
  today: number;
  earned_logs_today: number;
  next_reward: number;
  /** Segments that already earned coins today, and those that still can (one reward per segment a day). */
  earned_segments?: LogKind[];
  open_segments?: LogKind[];
  ladder: number[];
  logged_today: LogKind[];
  history: { id: string; amount: number; reason: 'log' | 'log_removed' | string; note?: string | null; day: string; at?: string | null }[];
};

export type DayItem = {
  at: string;
  kind: LogKind;
  /** you = logged by the member; checkin / run / recommendation / program = recorded by Gymmigo */
  source: 'you' | 'checkin' | 'run' | 'recommendation' | 'program' | string;
  title: string;
  subtitle?: string | null;
  kcal_burned?: number | null;
  kcal_eaten?: number | null;
  protein_g?: number | null;
  coins: number;
  log_id?: string | null;
  editable: boolean;
};

export type DayDetail = {
  date: string;
  is_today: boolean;
  can_log: boolean;
  items: DayItem[];
  plans: { id: string; type: string; title?: string | null; done: boolean }[];
  totals: { kcal_burned_estimated: number; active_minutes: number; meals: number; kcal_eaten: number | null; workouts: number; activities: number };
  health: { steps: number; sleep_hours: number | null; active_kcal: number } | null;
  coins: number;
  tasks_done: string[];
};
