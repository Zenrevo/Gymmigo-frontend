import api from '../utils/api';
import { http, pathId } from './envelope';
import type {
  Achievement, AuthorCard, Challenge, ChallengeDetail, Comment, CommunityEvent, CommunityProfile, CursorPage, NewChallenge, NewEvent,
  NewPost, NumberPage, Post, PostKind, ReportReason, ReportTarget, SearchResults,
} from './communityTypes';

export * from './communityTypes';

export type FeedTab = 'for_you' | 'following';
export type EventsTab = 'upcoming' | 'nearby' | 'going' | 'hosting' | 'past';
export type ChallengesTab = 'active' | 'joined' | 'official' | 'mine';
export type SearchType = 'all' | 'people' | 'posts' | 'events' | 'challenges';

const P = '/community';
const patch = async <T,>(url: string, body: unknown) => (await api.patch<{ data: T }>(url, body)).data.data;

/** Community mode (same API as the app). */
export const communityApi = {
  feed: (tab: FeedTab, cursor?: string | null) => http.get<CursorPage<Post>>(`${P}/feed`, { params: { tab, ...(cursor ? { cursor } : {}) } }),
  post: (id: string) => http.get<Post>(`${P}/posts/${pathId(id)}`),
  createPost: (body: NewPost) => http.post<Post>(`${P}/posts`, body),
  deletePost: (id: string) => http.delete<{ id: string }>(`${P}/posts/${pathId(id)}`),
  like: (id: string) => http.post<{ like_count: number; liked: boolean }>(`${P}/posts/${pathId(id)}/like`),
  unlike: (id: string) => http.delete<{ like_count: number; liked: boolean }>(`${P}/posts/${pathId(id)}/like`),
  share: (id: string) => http.post<{ url: string }>(`${P}/posts/${pathId(id)}/share`),
  comments: (id: string, cursor?: string | null) => http.get<CursorPage<Comment>>(`${P}/posts/${pathId(id)}/comments`, { params: cursor ? { cursor } : {} }),
  comment: (id: string, text: string, parentId?: string | null) =>
    http.post<Comment>(`${P}/posts/${pathId(id)}/comments`, { text, ...(parentId ? { parent_id: parentId } : {}) }),
  deleteComment: (id: string) => http.delete<{ id: string }>(`${P}/comments/${pathId(id)}`),
  presign: (content_type: string, size?: number) =>
    http.post<{ upload_url: string; url: string; type: 'image' | 'video'; content_type: string; max_bytes: number }>(`${P}/media/presign`, { content_type, size }),

  profile: (id: string) => http.get<CommunityProfile>(`${P}/users/${pathId(id)}`),
  userPosts: (id: string, kind?: PostKind | null, cursor?: string | null) =>
    http.get<CursorPage<Post>>(`${P}/users/${pathId(id)}/posts`, { params: { ...(kind ? { kind } : {}), ...(cursor ? { cursor } : {}) } }),
  suggestedPeople: () => http.get<{ city: string | null; items: AuthorCard[] }>(`${P}/people/suggested`),
  blocks: () => http.get<{ items: AuthorCard[] }>(`${P}/blocks`),
  block: (id: string) => http.post<{ blocked: boolean }>(`${P}/blocks/${pathId(id)}`),
  unblock: (id: string) => http.delete<{ blocked: boolean }>(`${P}/blocks/${pathId(id)}`),
  report: (target_type: ReportTarget, target_id: string, reason: ReportReason, note?: string) =>
    http.post<{ reported: boolean; hidden: boolean }>(`${P}/reports`, { target_type, target_id, reason, note }),

  search: (q: string, type: SearchType = 'all') => http.get<SearchResults>(`${P}/search`, { params: { q, type } }),
  trending: () => http.get<{ posts: Post[]; tags: { tag: string; count: number }[] }>(`${P}/trending`),
  achievements: () => http.get<Achievement[]>(`${P}/achievements/suggestions`),

  events: (tab: EventsTab, page = 1, near?: { lat: number; lng: number } | null) =>
    http.get<NumberPage<CommunityEvent>>(`${P}/events`, { params: { tab, page, ...(near ?? {}) } }),
  event: (id: string) => http.get<CommunityEvent>(`${P}/events/${pathId(id)}`),
  createEvent: (body: NewEvent) => http.post<CommunityEvent>(`${P}/events`, body),
  updateEvent: (id: string, body: Partial<NewEvent>) => patch<CommunityEvent>(`${P}/events/${pathId(id)}`, body),
  cancelEvent: (id: string) => http.post<CommunityEvent>(`${P}/events/${pathId(id)}/cancel`),
  rsvp: (id: string) => http.post<CommunityEvent>(`${P}/events/${pathId(id)}/rsvp`),
  leaveEvent: (id: string) => http.delete<CommunityEvent>(`${P}/events/${pathId(id)}/rsvp`),
  attendees: (id: string) => http.get<{ items: (AuthorCard & { status: string })[]; is_host: boolean }>(`${P}/events/${pathId(id)}/attendees`),
  checkIn: (id: string, userId: string) => http.post<{ status: string }>(`${P}/events/${pathId(id)}/check-in/${pathId(userId)}`),
  startRun: (id: string) => http.post<{ event: CommunityEvent; room_id: string; code?: string }>(`${P}/events/${pathId(id)}/start-run`),

  challenges: (tab: ChallengesTab, page = 1) => http.get<NumberPage<Challenge>>(`${P}/challenges`, { params: { tab, page } }),
  challenge: (id: string) => http.get<ChallengeDetail>(`${P}/challenges/${pathId(id)}`),
  createChallenge: (body: NewChallenge) => http.post<ChallengeDetail>(`${P}/challenges`, body),
  joinChallenge: (id: string) => http.post<ChallengeDetail>(`${P}/challenges/${pathId(id)}/join`),
  leaveChallenge: (id: string) => http.delete<Challenge>(`${P}/challenges/${pathId(id)}/join`),
  tick: (id: string) => http.post<ChallengeDetail>(`${P}/challenges/${pathId(id)}/tick`),
};
