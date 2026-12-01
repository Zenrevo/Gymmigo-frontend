import { http, pathId } from './envelope';
import api from '../utils/api';
import type { AnalyticsRange, CoinsSummary, DayDetail, MemberAnalytics, MemberLog, NewLog, TodayTask, TodayTasks } from './memberHomeTypes';

export * from './memberHomeTypes';

/** Member home: analytics, daily "Today" tasks, logs, Migo Coins and one day in full (/members/me/…). */
export const memberHomeApi = {
  analytics: (range: AnalyticsRange = '30d') => http.get<MemberAnalytics>('/members/me/analytics', { params: { range } }),
  tasks: () => http.get<TodayTasks>('/members/me/tasks'),
  /** Dismiss or reopen; tasks tick themselves off when the member actually does them. */
  setTask: async (taskId: string, status: 'dismissed' | 'open') => (await api.patch<{ data: TodayTask }>(`/members/me/tasks/${pathId(taskId)}`, { status })).data.data,
  addLog: (body: NewLog) => http.post<{ log: MemberLog; coins_earned: number; balance: number; next_reward: number }>('/members/me/logs', body),
  logs: (date?: string) => http.get<MemberLog[]>('/members/me/logs', { params: date ? { date } : {} }),
  deleteLog: (logId: string) => http.delete<{ id: string }>(`/members/me/logs/${pathId(logId)}`),
  coins: () => http.get<CoinsSummary>('/members/me/coins'),
  day: (day: string) => http.get<DayDetail>(`/members/me/day/${pathId(day)}`),
};
