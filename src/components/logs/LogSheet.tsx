import { useEffect, useState } from 'react';
import { Button, Chip, SegmentedControl, Sheet, Text, TextField, useToast } from '../kit';
import { memberHomeApi, type LogKind } from '../../api/memberHome';
import { getApiErrorMessage } from '../../utils/api';
import { trackAction } from '../../features/usage/appActivity';
import { logSheet, segmentReward, useCoins, useRefreshAfterLog } from '../../features/today/today';
import { ACTIVITY_TYPES, emptyForm, INTENSITIES, MEAL_TYPES, PLACES, toNewLog, WORKOUT_TYPES, type LogForm } from './logForm';

const TITLES: Record<LogKind, string> = { meal: 'Log a meal', workout: 'Log a workout', activity: 'Log an activity' };
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Log a meal, a workout done outside the gym, or an activity. One sheet for the whole member site. */
export default function LogSheet() {
  const { open, kind: initialKind, date, prefill } = logSheet.use(s => s);
  const [kind, setKind] = useState<LogKind>(initialKind);
  const [f, setF] = useState<LogForm>(emptyForm(initialKind));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const coins = useCoins(open);
  const refresh = useRefreshAfterLog();
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    setKind(initialKind);
    setF({ ...emptyForm(initialKind), ...Object.fromEntries(Object.entries(prefill ?? {}).filter(([, v]) => v !== undefined && v !== '')) });
    setError(null);
  }, [open, initialKind, prefill]);

  const close = () => logSheet.set({ open: false });
  const set = (patch: Partial<LogForm>) => setF(p => ({ ...p, ...patch }));
  const isToday = !date || date === todayIso();
  const reward = isToday ? segmentReward(coins.data, kind) : 0;
  const segmentDone = !!coins.data?.earned_segments?.includes(kind);

  const save = async () => {
    const { body, error: e } = toNewLog(kind, f, isToday ? undefined : date);
    if (!body) return setError(e ?? 'Check the details.');
    setBusy(true);
    setError(null);
    try {
      const res = await memberHomeApi.addLog(body);
      trackAction(`log:${kind}`);
      await refresh();
      toast({ tone: 'success', title: res.coins_earned ? `Logged · +${res.coins_earned} Migo Coins` : 'Logged' });
      close();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const chips = (options: readonly { value: string; label: string }[], value: string, on: (v: string) => void, label?: string) => (
    <div className="flex flex-col gap-2">
      {label ? <span className="t-label text-ink-muted">{label}</span> : null}
      <div className="flex flex-wrap gap-2">
        {options.map(o => (
          <Chip key={o.value} label={o.label} selected={value === o.value} onClick={() => on(o.value)} />
        ))}
      </div>
    </div>
  );
  const digits = (v: string) => v.replace(/\D/g, '');

  return (
    <Sheet
      open={open}
      onClose={close}
      eyebrow={isToday ? (reward ? `TODAY · +${reward} COINS` : 'TODAY') : date}
      title={TITLES[kind]}
      footer={<Button label="Save log" fullWidth loading={busy} onClick={save} />}>
      <div className="flex flex-col gap-4">
        <SegmentedControl<LogKind>
          aria-label="What to log"
          value={kind}
          onChange={k => {
            setKind(k);
            setF(p => ({ ...emptyForm(k), mealType: p.mealType }));
            setError(null);
          }}
          options={[
            { value: 'meal', label: 'Meal' },
            { value: 'workout', label: 'Workout' },
            { value: 'activity', label: 'Activity' },
          ]}
        />
        {kind === 'meal' ? (
          <>
            {chips(MEAL_TYPES, f.mealType, mealType => set({ mealType }))}
            <TextField label="What did you eat?" placeholder="Dal, 2 rotis, salad" value={f.items} maxLength={300} onChange={e => set({ items: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Calories" optional inputMode="numeric" value={f.kcal} onChange={e => set({ kcal: digits(e.target.value) })} />
              <TextField label="Protein g" optional inputMode="numeric" value={f.protein} onChange={e => set({ protein: digits(e.target.value) })} />
            </div>
          </>
        ) : kind === 'workout' ? (
          <>
            {chips(WORKOUT_TYPES, f.type, type => set({ type }))}
            <TextField label="Minutes" inputMode="numeric" value={f.minutes} onChange={e => set({ minutes: digits(e.target.value) })} />
            {chips(PLACES, f.where, where => set({ where }), 'Where')}
            {chips(INTENSITIES, f.intensity, intensity => set({ intensity }), 'How hard')}
            <TextField label="Note" optional placeholder="Leg day with Ravi" value={f.note} maxLength={120} onChange={e => set({ note: e.target.value })} />
          </>
        ) : (
          <>
            {chips(ACTIVITY_TYPES, f.type, type => set({ type }))}
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Minutes" inputMode="numeric" value={f.minutes} onChange={e => set({ minutes: digits(e.target.value) })} />
              <TextField label="Distance km" optional inputMode="decimal" value={f.distance} onChange={e => set({ distance: e.target.value.replace(/[^\d.]/g, '') })} />
            </div>
            <TextField label="Note" optional placeholder="Badminton with friends" value={f.note} maxLength={120} onChange={e => set({ note: e.target.value })} />
          </>
        )}
        {error ? (
          <Text variant="footnote" tone="danger" role="alert">
            {error}
          </Text>
        ) : (
          <Text variant="caption" tone="subtle">
            {isToday
              ? reward
                ? `Your first ${kind} today earns ${reward} Migo Coins.`
                : segmentDone
                  ? `You’ve earned today’s ${kind} coins. More ${kind} logs still help Migo coach you.`
                  : 'You’ve earned all of today’s coins. Logs still help Migo coach you.'
              : 'Logs for past days help Migo, but earn no coins.'}
          </Text>
        )}
      </div>
    </Sheet>
  );
}
