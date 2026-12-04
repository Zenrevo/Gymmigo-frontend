import { Link } from 'react-router-dom';
import { ArrowRight, Lock, Pencil, Users } from 'lucide-react';
import BrandLogo from '../../components/BrandLogo';
import { Button, ErrorState, Skeleton } from '../../components/kit';
import { CardDetails, UniversalCardView } from '../../components/fitcard/UniversalCard';
import { CardShare } from '../../components/fitcard/CardShare';
import { useAuth } from '../../context/AuthContext';
import { usePublicCard } from '../../features/fitcard/hooks';
import { compact, countLabel } from '../../features/fitcard/universalCard';

/**
 * Public Universal Fitness Card (/fitness-card/:code), the page the QR and share links open. Anyone can see it; signed-in
 * people can jump to the Community profile to follow. The owner gets an "Edit card" button.
 */
export function UniversalCardPage({ code }: { code: string }) {
  const { user } = useAuth();
  const q = usePublicCard(code);
  const card = q.data;

  return (
    <main className="min-h-screen bg-background text-ink">
      <div className="mx-auto flex w-full max-w-[520px] flex-col gap-5 px-4 pb-16 pt-[max(16px,env(safe-area-inset-top))]">
        <header className="flex items-center justify-between gap-3">
          <Link to="/" aria-label="Gymmigo home">
            <BrandLogo size={36} />
          </Link>
          {card?.is_owner ? <Button label="Edit card" icon={Pencil} size="sm" variant="secondary" to="/app/profile/card" /> : null}
        </header>

        {q.isLoading ? (
          <Skeleton className="h-[520px]" rounded="xl" />
        ) : !card ? (
          <ErrorState title="Fitness Card not found" message="This card link isn’t active, or the owner has blocked you." onRetry={() => q.refetch()} />
        ) : (
          <>
            <UniversalCardView card={card} />

            {card.community ? (
              <section className="flex items-center gap-3 rounded-gm-xl border border-border bg-surface p-4" data-testid="card-community">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-gm-md bg-surface-sunken text-accent-text">
                  {card.community.is_private ? <Lock size={20} aria-hidden /> : <Users size={20} aria-hidden />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="t-body-strong block truncate text-ink">
                    {card.community.username ? `@${card.community.username}` : card.person.name} on Gymmigo Community
                  </span>
                  <span className="t-caption block text-ink-subtle">
                    {countLabel(card.community.followers, 'follower')} · {compact(card.community.following)} following · {countLabel(card.community.posts, 'post')}
                  </span>
                </span>
                <Button
                  label={card.is_owner ? 'Open' : 'Follow'}
                  size="sm"
                  to={card.community.path}
                />
              </section>
            ) : null}

            <CardDetails card={card} />

            {card.is_owner ? (
              <CardShare card={card} />
            ) : (
              <>
                <CardShare card={card} layout="row" />
                {!user ? (
                  <section className="rounded-gm-xl border border-border bg-surface p-4">
                    <p className="t-title text-ink">Get your own Fitness Card</p>
                    <p className="t-footnote mt-1 text-ink-muted">Your streak, sessions, runs and badges in one card, verified by your gym and coach.</p>
                    <Button label="Join Gymmigo" iconRight={ArrowRight} to="/login" className="mt-3" fullWidth />
                  </section>
                ) : null}
              </>
            )}
            <p className="t-caption text-center text-ink-subtle">Viewed {card.fitness_card.view_count === 1 ? 'once' : `${compact(card.fitness_card.view_count)} times`}</p>
          </>
        )}
      </div>
    </main>
  );
}
