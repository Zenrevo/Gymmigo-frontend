import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '../../components/kit';
import { getApiErrorMessage } from '../../utils/api';

export const trainerKey = ['trainer'] as const;

/** Runs a trainer action with a toast and refreshes every trainer query. */
export function useTrainerAction() {
  const qc = useQueryClient();
  const toast = useToast();
  return async (fn: () => Promise<unknown>, success: string) => {
    try {
      await fn();
      toast({ tone: 'success', title: success });
      await qc.invalidateQueries({ queryKey: trainerKey });
      return true;
    } catch (e) {
      toast({ tone: 'danger', title: 'Could not save', message: getApiErrorMessage(e) });
      return false;
    }
  };
}
