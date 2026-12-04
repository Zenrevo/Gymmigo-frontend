/** Admin › CRM API (/admin/crm/*): types and calls. */
import { adminDelete, adminGet, adminHttp, adminPatch, adminPost, type Paged } from '../api';

export type Stage = 'new' | 'activated' | 'engaged' | 'at_risk' | 'dormant' | 'churned';
export type Role = 'member' | 'trainer' | 'gym_owner';

export type Contact = {
  user_id: string;
  name: string | null;
  username: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  roles: string[];
  primary_role: Role;
  is_banned: boolean;
  signup_at: string | null;
  last_active_at: string | null;
  active_days_30d: number;
  events_30d: number;
  training_30d: number;
  social_30d: number;
  spend_total: number;
  spend_30d: number;
  refunds_total: number;
  payments_count: number;
  ltv: number;
  first_paid_at: string | null;
  last_paid_at: string | null;
  active_memberships: number;
  membership_ends_on: string | null;
  home_gym_id: string | null;
  home_gym: string | null;
  followers: number;
  lifecycle_stage: Stage;
  computed_stage: Stage;
  stage_overridden: boolean;
  health_score: number;
  tags: string[];
  owner_admin_id: string | null;
  owner: string | null;
  open_tasks: number;
  refreshed_at: string | null;
};

export type StageCount = { stage: Stage; label: string; count: number };
export type ContactList = Paged<Contact> & { facets: { stages: StageCount[] }; summary: { ltv: number; avg_health: number }; refreshed_at: string | null };

export type Note = { id: string; body: string; pinned: boolean; admin_id: string | null; author: string | null; created_at: string; updated_at: string };
export type Task = {
  id: string;
  user_id: string | null;
  person?: string | null;
  title: string;
  notes: string | null;
  due_at: string | null;
  priority: 'low' | 'normal' | 'high';
  status: 'open' | 'done' | 'cancelled';
  overdue: boolean;
  assignee_admin_id: string | null;
  assignee: string | null;
  created_by: string | null;
  completed_at: string | null;
  created_at: string;
};
export type Tag = { id: string; name: string; color: string; description?: string | null; count?: number };

export type CrmEvent = {
  id: number;
  at: string;
  user_id: string | null;
  person?: string | null;
  gym_id: string | null;
  source: string;
  source_id: string;
  kind: string;
  category: string;
  title: string;
  amount: number | null;
  status: string | null;
  props: Record<string, unknown>;
};

export type LedgerItem = {
  kind: string;
  kind_label: string;
  id: string;
  direction: 'in' | 'out';
  at: string | null;
  user_id: string | null;
  person: string | null;
  phone: string | null;
  gym_id: string | null;
  gym: string | null;
  amount: number;
  total: number | null;
  status: string | null;
  method: string | null;
  reference: string | null;
  note: string | null;
  flags: string[];
  flag_labels: string[];
};
export type Ledger = Paged<LedgerItem> & {
  summary: { kind: string; label: string; status: string; amount: number; count: number }[];
  totals: { collected: number; paid_out: number; net: number };
  window: { from: string; to: string };
  kinds: { key: string; label: string }[];
  flag_labels: Record<string, string>;
};

export type Customer360 = {
  contact: Contact;
  notes: Note[];
  tasks: Task[];
  tags: Tag[];
  event_counts: Record<string, number>;
  money: { items: LedgerItem[]; totals: Ledger['totals']; total: number } | null;
  campaigns_received: number;
  stage_info: { computed: Stage; override: Stage | null; stages: { key: Stage; label: string }[] };
};

export type Condition = { field: string; op: string; value?: unknown };
export type Rules = { match: 'all' | 'any'; conditions: Condition[] };
export type FieldDef = { key: string; label: string; type: string; ops: string[]; options: string[] };
export type EventKind = { kind: string; category: string; count: number; last_at: string | null };
export type SegmentFields = { fields: FieldDef[]; stages: { key: Stage; label: string }[]; tags: string[]; event_kinds: EventKind[] };
export type Segment = { id: string; name: string; description: string | null; rules: Rules; summary: string; count: number | null; counted_at: string | null };
export type Preview = { count: number; reachable: number; summary: string; rules: Rules; sample: Contact[] };

export type CampaignStats = { audience: number; queued: number; delivered: number; pushed: number; failed: number; read: number; read_rate: number; push_rate: number };
export type Campaign = {
  id: string;
  name: string;
  segment_id: string | null;
  segment: string | null;
  rules: Rules;
  summary: string;
  title: string;
  body: string;
  screen: string | null;
  push: boolean;
  status: 'draft' | 'sending' | 'sent' | 'failed' | 'cancelled';
  audience_count: number;
  sent_count: number;
  pushed_count: number;
  failed_count: number;
  read_count?: number;
  error: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  stats?: CampaignStats | null;
  preview_count?: number;
  recipients?: { user_id: string; name: string | null; phone: string | null; status: string; pushed: boolean; sent_at: string | null; read_at: string | null }[];
};

export type Kpi = { label: string; value: number; previous: number; change_pct: number | null };
export type Overview = {
  customers: number;
  paying: number;
  avg_health: number;
  total_ltv: number;
  new_30d: number;
  members_with_active_membership: number;
  profiles_refreshed_at: string | null;
  stages: StageCount[];
  roles: Record<string, number>;
  dau: number;
  wau: number;
  mau: number;
  stickiness_pct: number | null;
  paying_30d: number;
  arppu_30d: number;
  kpis: Record<string, Kpi>;
};
export type Series = { days: string[]; series: { metric: string; label: string; dimension: string; values: number[] }[]; available: { key: string; label: string }[] };
export type Cohorts = { period: 'week' | 'month'; periods: number; cohorts: { cohort: string; size: number; retention: number[]; active: number[] }[] };
export type FunnelStep = { label: string; kinds: string[] };
export type FunnelResult = { steps: (FunnelStep & { users: number; from_start: number; from_previous: number })[]; days: number; within_days: number };
export type Ltv = {
  buckets: { bucket: string; count: number }[];
  by_role: { role: string; people: number; ltv: number; avg_paying: number }[];
  by_city: { city: string; paying: number; ltv: number }[];
  by_stage: { stage: Stage; label: string; people: number; ltv: number }[];
  top: Contact[];
};

export type PipelineSource = {
  source: string;
  label: string;
  layer: 'silver' | 'gold';
  table: string;
  last_run_at: string | null;
  watermark: string | null;
  last_rows: number;
  total_rows: number;
  duration_ms: number;
  error: string | null;
  kinds: { kind: string; count: number }[];
};
export type Pipeline = { silver: PipelineSource[]; gold: PipelineSource[]; events_total: number; healthy: boolean };
export type CatalogColumn = { name: string; type: string; nullable: boolean; pk: boolean; fk: string | null; class: 'pii' | 'secret' | 'financial' | 'health' | null };
export type CatalogTable = {
  table: string;
  layer: 'bronze' | 'silver' | 'gold' | 'crm';
  group: string;
  rows: number;
  bytes: number;
  freshness: string | null;
  freshness_column: string | null;
  pii: string[];
  sensitive: string[];
  columns: CatalogColumn[];
  feeds: string[];
};
export type Catalog = { tables: CatalogTable[]; generated_at: string; totals: { tables: number; rows: number; bytes: number; with_pii: number; by_layer: Record<string, number> } };
export type AdminOption = { id: string; name: string; role: string; me: boolean };

const B = '/crm';
export const crm = {
  contacts: (p: Record<string, unknown>) => adminGet<ContactList>(`${B}/contacts`, p),
  contact: (id: string) => adminGet<Customer360>(`${B}/contacts/${id}`),
  timeline: (id: string, p: Record<string, unknown>) => adminGet<{ items: CrmEvent[]; next: number | null }>(`${B}/contacts/${id}/timeline`, p),
  refresh: (id: string) => adminPost<{ etl: boolean }>(`${B}/contacts/${id}/refresh`),
  patchContact: (id: string, body: Record<string, unknown>) => adminPatch<Contact>(`${B}/contacts/${id}`, body),
  addNote: (id: string, body: { body: string; pinned?: boolean }) => adminPost<Note>(`${B}/contacts/${id}/notes`, body),
  patchNote: (id: string, body: { body?: string; pinned?: boolean }) => adminPatch<Note>(`${B}/notes/${id}`, body),
  deleteNote: (id: string) => adminDelete(`${B}/notes/${id}`),
  tags: () => adminGet<{ items: Tag[]; colors: string[] }>(`${B}/tags`),
  createTag: (body: { name: string; color?: string; description?: string }) => adminPost<Tag>(`${B}/tags`, body),
  patchTag: (id: string, body: Partial<Tag>) => adminPatch<Tag>(`${B}/tags/${id}`, body),
  deleteTag: (id: string) => adminDelete<{ removed_from: number }>(`${B}/tags/${id}`),
  tagContact: (id: string, names: string[]) => adminPost(`${B}/contacts/${id}/tags`, { names }),
  untagContact: (id: string, tagId: string) => adminDelete(`${B}/contacts/${id}/tags/${tagId}`),
  bulk: (body: Record<string, unknown>) => adminPost<{ action: string; count: number }>(`${B}/contacts/bulk`, body),
  tasks: (p: Record<string, unknown>) => adminGet<Paged<Task> & { counts: Record<string, number> }>(`${B}/tasks`, p),
  createTask: (body: Record<string, unknown>) => adminPost<Task>(`${B}/tasks`, body),
  patchTask: (id: string, body: Record<string, unknown>) => adminPatch<Task>(`${B}/tasks/${id}`, body),
  admins: () => adminGet<{ items: AdminOption[] }>(`${B}/admins`),
  fields: () => adminGet<SegmentFields>(`${B}/segments/fields`),
  preview: (rules: Rules) => adminPost<Preview>(`${B}/segments/preview`, { rules }),
  segments: () => adminGet<{ items: Segment[] }>(`${B}/segments`),
  createSegment: (body: { name: string; description?: string; rules: Rules }) => adminPost<Segment>(`${B}/segments`, body),
  patchSegment: (id: string, body: Partial<{ name: string; description: string; rules: Rules }>) => adminPatch<Segment>(`${B}/segments/${id}`, body),
  deleteSegment: (id: string) => adminDelete(`${B}/segments/${id}`),
  message: (id: string, body: { title: string; body: string; push: boolean }) => adminPost<{ notification_id: string; pushed: boolean }>(`${B}/contacts/${id}/message`, body),
  campaigns: () => adminGet<{ items: Campaign[]; screens: { key: string; label: string }[] }>(`${B}/campaigns`),
  campaign: (id: string) => adminGet<Campaign>(`${B}/campaigns/${id}`),
  createCampaign: (body: Record<string, unknown>) => adminPost<Campaign>(`${B}/campaigns`, body),
  patchCampaign: (id: string, body: Record<string, unknown>) => adminPatch<Campaign>(`${B}/campaigns/${id}`, body),
  deleteCampaign: (id: string) => adminDelete(`${B}/campaigns/${id}`),
  sendCampaign: (id: string, confirm_count: number) => adminPost<Campaign>(`${B}/campaigns/${id}/send`, { confirm_count }),
  transactions: (p: Record<string, unknown>) => adminGet<Ledger>(`${B}/transactions`, p),
  events: (p: Record<string, unknown>) => adminGet<Paged<CrmEvent> & { by_category: Record<string, number>; categories: string[] }>(`${B}/events`, p),
  eventKinds: () => adminGet<{ items: EventKind[] }>(`${B}/events/kinds`),
  overview: () => adminGet<Overview>(`${B}/analytics/overview`),
  series: (metrics: string[], days: number, by_dimension = false) => adminGet<Series>(`${B}/analytics/series`, { metrics: metrics.join(','), days, by_dimension }),
  cohorts: (period: 'week' | 'month', periods: number, role?: string) => adminGet<Cohorts>(`${B}/analytics/cohorts`, { period, periods, role }),
  funnels: () => adminGet<{ items: { key: string; label: string; steps: FunnelStep[] }[] }>(`${B}/analytics/funnels`),
  funnel: (steps: FunnelStep[], days: number, within_days: number) => adminPost<FunnelResult>(`${B}/analytics/funnel`, { steps, days, within_days }),
  ltv: () => adminGet<Ltv>(`${B}/analytics/ltv`),
  pipeline: () => adminGet<Pipeline>(`${B}/lakehouse/pipeline`),
  catalog: (refresh = false) => adminGet<Catalog>(`${B}/lakehouse/catalog`, { refresh }),
  run: (body: { full?: boolean; metric_days?: number }) =>
    adminPost<{ profiles: number; metric_rows: number; failed: string[]; sources: { source: string; rows: number; ok: boolean }[] }>(`${B}/lakehouse/run`, body),
};

/** Download a CSV export (the request carries the admin token, so a plain link can't be used). */
export async function downloadCsv(path: string, params: Record<string, unknown>, filename: string): Promise<void> {
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));
  const res = await adminHttp.get(`${B}${path}`, { params: clean, responseType: 'blob', timeout: 120000 });
  const url = URL.createObjectURL(res.data as Blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
