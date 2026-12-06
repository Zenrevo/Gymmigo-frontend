import { useState } from 'react';
import { Flag, Trash2, UserX, type LucideIcon } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { communityApi, type ReportReason, type ReportTarget } from '../../api/community';
import { getApiErrorMessage } from '../../utils/api';
import { confirmDialog, ListGroup, ListItem, Sheet, Text, useToast } from '../kit';

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'spam', label: 'Spam or scam' },
  { value: 'harassment', label: 'Bullying or harassment' },
  { value: 'nudity', label: 'Nudity or sexual content' },
  { value: 'violence', label: 'Violence or dangerous acts' },
  { value: 'self_harm', label: 'Self-harm or eating disorder' },
  { value: 'misinformation', label: 'False health information' },
  { value: 'other', label: 'Something else' },
];

/** An extra row in the "…" menu (edit, pin, save, mute…). */
export type SheetAction = { key: string; icon: LucideIcon; title: string; subtitle?: string; destructive?: boolean; onPress: () => void };

export type SafetyTarget = {
  type: ReportTarget;
  id: string;
  userId?: string;
  userName?: string;
  mine?: boolean;
  onDelete?: () => Promise<void> | void;
  actions?: SheetAction[];
};

/** "…" menu: delete yours, or report (anonymous) and block. */
export function SafetySheet({ target, onClose }: { target: SafetyTarget | null; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [step, setStep] = useState<'menu' | 'report'>('menu');
  const close = () => {
    setStep('menu');
    onClose();
  };
  if (!target) return null;

  const report = async (reason: ReportReason) => {
    try {
      const r = await communityApi.report(target.type, target.id, reason);
      toast({ tone: 'success', title: 'Thanks for telling us', message: r.hidden ? 'It’s hidden while we review it.' : 'We’ll review it. Reports are anonymous.' });
      qc.invalidateQueries({ queryKey: ['community'] });
    } catch (e) {
      toast({ tone: 'error', title: 'Report not sent', message: getApiErrorMessage(e) });
    }
    close();
  };
  const block = async () => {
    close();
    if (!target.userId) return;
    const ok = await confirmDialog({
      title: `Block ${target.userName ?? 'this person'}?`,
      message: 'You won’t see each other’s posts, comments or profiles, and follows are removed. They aren’t told.',
      confirmLabel: 'Block',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await communityApi.block(target.userId);
      qc.invalidateQueries({ queryKey: ['community'] });
      toast({ tone: 'success', title: 'Blocked', message: 'Unblock any time from Community › Me › Blocked.' });
    } catch (e) {
      toast({ tone: 'error', title: 'Couldn’t block', message: getApiErrorMessage(e) });
    }
  };
  const remove = async () => {
    close();
    if (await confirmDialog({ title: 'Delete this?', message: 'It’s removed for everyone. This can’t be undone.', confirmLabel: 'Delete', tone: 'danger' })) await target.onDelete?.();
  };

  return (
    <Sheet open onClose={close} title={step === 'report' ? 'Why are you reporting this?' : 'Options'}>
      {step === 'menu' ? (
        <ListGroup>
          {target.actions?.map(a => (
            <ListItem
              key={a.key}
              icon={a.icon}
              title={a.title}
              subtitle={a.subtitle}
              destructive={a.destructive}
              onClick={() => {
                close();
                a.onPress();
              }}
            />
          ))}
          {target.mine && target.onDelete ? <ListItem icon={Trash2} title="Delete" destructive onClick={remove} /> : null}
          {!target.mine ? <ListItem icon={Flag} title="Report" subtitle="Anonymous" onClick={() => setStep('report')} /> : null}
          {!target.mine && target.userId ? <ListItem icon={UserX} title={`Block ${target.userName ?? ''}`.trim()} destructive onClick={block} /> : null}
        </ListGroup>
      ) : (
        <div className="flex flex-col gap-3">
          <Text variant="footnote" tone="muted">
            Three reports hide it until our team reviews it. If someone is in danger, call 112.
          </Text>
          <ListGroup>
            {REASONS.map(r => (
              <ListItem key={r.value} title={r.label} onClick={() => report(r.value)} />
            ))}
          </ListGroup>
        </div>
      )}
    </Sheet>
  );
}
