import { AppBar, Button, Card, ErrorState, PageHeader, SectionHeader, SignatureCard, Skeleton, Text } from '../../components/kit';
import { LADDER, openLog, segmentReward, useCoins } from '../../features/today/today';

/** Migo Coins: balance, today's 10 · 8 · 5 · 3 ladder, how to earn, history. */
export default function CoinsPage() {
  const q = useCoins();
  const c = q.data;
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <AppBar caption="MIGO COINS" backTo="/app/dashboard" />
      <PageHeader title="Migo Coins" subtitle="Earn coins every day you log meals, workouts and activities." />
      {q.isLoading ? (
        <Skeleton className="h-64" />
      ) : q.isError || !c ? (
        <ErrorState title="Couldn’t load your coins" onRetry={() => q.refetch()} />
      ) : (
        <>
          <SignatureCard className="flex flex-col gap-1">
            <Text variant="label" tone="accent">Balance</Text>
            <p className="t-hero text-white">{c.balance}</p>
            <Text variant="footnote" className="text-white/60">{c.today ? `+${c.today} today` : 'Nothing earned yet today'}</Text>
          </SignatureCard>
          <section className="flex flex-col gap-3">
            <SectionHeader label="Today" meta={`${c.earned_logs_today} of ${LADDER.length} earned`} />
            <Card className="flex flex-col gap-3">
              <div className="grid grid-cols-3 gap-2">
                {(['meal', 'workout', 'activity'] as const).map(k => {
                  const got = !!c.earned_segments?.includes(k);
                  const pays = segmentReward(c, k);
                  return (
                    <div key={k} className={`flex flex-col items-center rounded-gm-md py-3 ${got ? 'bg-accent text-white' : 'bg-surface-sunken text-ink'}`} aria-label={`${k}: ${got ? 'earned today' : pays ? `${pays} coins` : 'no coins left today'}`}>
                      <span className="t-title">{got ? '✓' : pays ? `+${pays}` : '–'}</span>
                      <span className="t-label-sm capitalize opacity-80">{k}</span>
                    </div>
                  );
                })}
              </div>
              <Text variant="footnote" tone="muted">{c.next_reward ? `Your first log in an open segment earns ${c.next_reward} coins.` : 'All of today’s coins earned. Come back tomorrow.'}</Text>
              <Button label="Log something" size="md" onClick={() => openLog('meal')} />
            </Card>
          </section>
          <section className="flex flex-col gap-3">
            <SectionHeader label="How to earn" />
            <Card className="flex flex-col gap-2">
              <Text>Every day, your first meal, first workout and first activity each earn coins: 10 for the first, 8 for the second and 5 for the third (23 a day). More logs of the same kind are saved but earn nothing.</Text>
              <Text variant="footnote" tone="muted">
                Meals, workouts at home or another gym, walks, sports — and what Gymmigo records for you (gym sessions, runs, Migo plans done) all count.
                Logs for past days help Migo but earn no coins. Deleting a log takes its coins back.
              </Text>
            </Card>
          </section>
          <section className="flex flex-col gap-3">
            <SectionHeader label="History" />
            <Card className="flex flex-col divide-y divide-border">
              {c.history.length ? (
                c.history.map(h => (
                  <div key={h.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="t-subtitle truncate text-ink">{h.note || (h.reason === 'log' ? 'Log' : 'Log removed')}</p>
                      <p className="t-caption text-ink-subtle">{new Date(`${h.day}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}{h.reason === 'log_removed' ? ' · removed' : ''}</p>
                    </div>
                    <span className={`t-title ${h.amount > 0 ? 'text-accent-text' : 'text-danger'}`}>{h.amount > 0 ? `+${h.amount}` : h.amount}</span>
                  </div>
                ))
              ) : (
                <Text variant="footnote" tone="muted">No coins yet. Log your first meal to earn 10.</Text>
              )}
            </Card>
          </section>
        </>
      )}
    </div>
  );
}
