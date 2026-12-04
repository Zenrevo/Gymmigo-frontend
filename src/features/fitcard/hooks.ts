import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { profileApi } from '../../api/profile';
import { profileKeys } from '../../hooks/useProfileQueries';
import type { CardPatch, UniversalCard } from './universalCard';

export const cardKeys = {
  mine: profileKeys.fitnessCard,
  public: (code: string) => ['fitcard', 'public', code.toUpperCase()] as const,
};

/** My Universal Fitness Card (with settings). */
export const useMyCard = () => useQuery({ queryKey: cardKeys.mine, queryFn: async () => (await profileApi.fitnessCard()) as UniversalCard | null });

export const usePublicCard = (code: string) =>
  useQuery({ queryKey: cardKeys.public(code), queryFn: () => profileApi.publicFitnessCard(code), enabled: !!code, retry: false });

/** Save colour / sections / handles; the server returns the fresh card, which replaces the cached one. */
export function useUpdateCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CardPatch) => profileApi.updateFitnessCard(body),
    onSuccess: card => {
      qc.setQueryData(cardKeys.mine, card);
      qc.invalidateQueries({ queryKey: profileKeys.me });
      qc.invalidateQueries({ queryKey: ['community'] });
    },
  });
}
