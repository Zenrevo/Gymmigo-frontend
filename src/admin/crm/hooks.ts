/** CRM data hooks (kept apart from components for fast refresh). */
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { crm, type Rules } from './api';

export const EMPTY_RULES: Rules = { match: 'all', conditions: [] };

export function useCrmAdmins() {
  return useQuery({ queryKey: ['admin', 'crm', 'admins'], queryFn: () => crm.admins(), staleTime: 300_000 });
}
export function useCrmTags() {
  return useQuery({ queryKey: ['admin', 'crm', 'tags'], queryFn: () => crm.tags(), staleTime: 60_000 });
}
export function useSegmentFields() {
  return useQuery({ queryKey: ['admin', 'crm', 'fields'], queryFn: () => crm.fields(), staleTime: 300_000 });
}

/** Debounced live audience preview for a rule set. */
export function usePreview(rules: Rules, enabled: boolean) {
  const [debounced, setDebounced] = useState(rules);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(rules), 400);
    return () => clearTimeout(t);
  }, [rules]);
  return useQuery({
    queryKey: ['admin', 'crm', 'preview', debounced],
    queryFn: () => crm.preview(debounced),
    enabled,
    retry: false,
  });
}
