import { Check, ExternalLink, Eye } from 'lucide-react';
import { AppBar, Button, ErrorState, ListGroup, ListItem, Skeleton, Text, Toggle, cn, useToast } from '../../components/kit';
import { CardShare } from '../../components/fitcard/CardShare';
import { SocialHandlesEditor } from '../../components/fitcard/SocialHandlesEditor';
import { UniversalCardView } from '../../components/fitcard/UniversalCard';
import { useMyCard, useUpdateCard } from '../../features/fitcard/hooks';
import { CARD_THEMES, SECTION_LABEL, sectionsFor, type CardPatch, type CardSection, type CardTheme } from '../../features/fitcard/universalCard';
import { getApiErrorMessage } from '../../utils/api';

/**
 * My Universal Fitness Card (/app/profile/card): live preview, share as a Story image or link, pick the colour, choose
 * which sections are public, and add accounts on other apps (the same ones the Community profile shows).
 */
export default function MyFitnessCardPage() {
  const q = useMyCard();
  const update = useUpdateCard();
  const toast = useToast();
  const card = q.data;
  const settings = card?.settings;

  const save = async (body: CardPatch, done?: string) => {
    try {
      await update.mutateAsync(body);
      if (done) toast({ tone: 'success', title: done });
      return true;
    } catch (e) {
      toast({ tone: 'error', title: 'Couldn’t save', message: getApiErrorMessage(e) });
      return false;
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-5 pb-10">
      <AppBar caption="Universal Fitness Card" backTo="/app/profile" />
      {q.isLoading ? (
        <Skeleton className="h-[480px]" rounded="xl" />
      ) : !card || !settings ? (
        <ErrorState title="Your card isn’t ready" message="Try again in a moment." onRetry={() => q.refetch()} />
      ) : (
        <>
          <Text variant="footnote" tone="muted">
            One card for your whole fitness identity: verified stats and badges, your gym, your Community and your accounts on other apps. Anyone with the
            QR or link sees only what you make public.
          </Text>
          <UniversalCardView card={card} />
          <CardShare card={card} />
          <Button label="View public card" icon={Eye} variant="ghost" to={`/fitness-card/${card.fitness_card.card_code}`} />

          <section className="flex flex-col gap-2">
            <Text variant="label" tone="subtle">
              Card colour
            </Text>
            <div className="flex gap-3" role="radiogroup" aria-label="Card colour">
              {settings.themes.map((t: CardTheme) => {
                const c = CARD_THEMES[t];
                const on = settings.theme === t;
                return (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={c.label}
                    onClick={() => !on && save({ theme: t })}
                    className={cn('flex h-12 w-12 items-center justify-center rounded-full ring-offset-2 ring-offset-background transition', on ? 'ring-2 ring-ink' : 'hover:scale-105')}
                    style={{ background: `linear-gradient(135deg, ${c.from}, ${c.to})` }}>
                    {on ? <Check size={20} className="text-white" aria-hidden /> : null}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="flex flex-col gap-2">
            <Text variant="label" tone="subtle">
              Public on your card
            </Text>
            <Text variant="caption" tone="subtle">
              Your name, photo, Fitness ID and QR always show.
            </Text>
            <ListGroup>
              {sectionsFor(card.person.roles).map((s: CardSection) => (
                <ListItem
                  key={s}
                  title={SECTION_LABEL[s].title}
                  subtitle={SECTION_LABEL[s].hint}
                  right={<Toggle checked={settings.show[s]} onChange={v => save({ show: { [s]: v } })} label={`Show ${SECTION_LABEL[s].title}`} />}
                />
              ))}
            </ListGroup>
          </section>

          <section className="flex flex-col gap-2">
            <Text variant="label" tone="subtle">
              Accounts on other apps
            </Text>
            <Text variant="caption" tone="subtle">
              Shown on your card and your Community profile.
            </Text>
            <SocialHandlesEditor saved={settings.social_handles} busy={update.isPending} onSave={patch => save({ social_handles: patch }, 'Accounts saved')} />
          </section>

          {card.community ? (
            <ListGroup>
              <ListItem icon={ExternalLink} title="Community profile" subtitle={card.community.username ? `@${card.community.username}` : undefined} to={card.community.path} />
            </ListGroup>
          ) : null}
        </>
      )}
    </div>
  );
}
