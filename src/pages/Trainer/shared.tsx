import { BadgeCheck, Clock, ShieldAlert } from 'lucide-react';
import { Badge, Button, Card, Text, type Tone } from '../../components/kit';
import type { TrainerStats } from './api';

const STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: 'Request', tone: 'warning' },
  pending_confirmation: { label: 'Requested', tone: 'warning' },
  confirmed: { label: 'Active', tone: 'success' },
  scheduled: { label: 'Scheduled', tone: 'info' },
  in_progress: { label: 'In progress', tone: 'accent' },
  completed: { label: 'Completed', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  rejected: { label: 'Declined', tone: 'neutral' },
  no_show: { label: 'No-show', tone: 'danger' },
  expired: { label: 'Expired', tone: 'neutral' },
};

export function StatusBadge({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: status.replace(/_/g, ' '), tone: 'neutral' as Tone };
  return <Badge label={s.label} tone={s.tone} />;
}

export function PayBadge({ status }: { status: string }) {
  return status === 'paid' ? <Badge label="Paid" tone="success" /> : <Badge label="Cash due" tone="warning" />;
}

/** Shown until Gymmigo verifies the trainer: members can't find or book them yet. */
export function VerificationBanner({ stats }: { stats?: TrainerStats }) {
  const s = stats?.verification_status;
  if (!s || s === 'verified') return null;
  if (s === 'rejected') {
    return (
      <Card padding="md" className="flex items-start gap-3 border-danger/40 bg-danger-soft">
        <ShieldAlert size={20} className="mt-0.5 shrink-0 text-danger" aria-hidden />
        <div className="min-w-0 flex-1">
          <Text variant="bodyStrong">Verification needs changes</Text>
          <Text variant="footnote" tone="muted">
            {stats?.rejection_reason || 'Gymmigo could not verify your profile.'} Update your profile and certificates, and we'll review it again.
          </Text>
        </div>
        <Button size="sm" variant="secondary" to="/app/trainer/profile">Fix profile</Button>
      </Card>
    );
  }
  return (
    <Card padding="md" className="flex items-start gap-3 border-warning/40 bg-warning-soft">
      <Clock size={20} className="mt-0.5 shrink-0 text-warning" aria-hidden />
      <div className="min-w-0 flex-1">
        <Text variant="bodyStrong">Gymmigo is verifying your profile</Text>
        <Text variant="footnote" tone="muted">
          Members can find and book you once you're approved. Meanwhile, add packages, your weekly hours and certificates so you're ready.
        </Text>
      </div>
    </Card>
  );
}

export function VerifiedTag({ status }: { status?: string | null }) {
  return status === 'verified' ? (
    <span className="inline-flex items-center gap-1 text-success">
      <BadgeCheck size={16} aria-hidden />
      <Text variant="caption" tone="success">Verified</Text>
    </span>
  ) : null;
}
