import api from '../utils/api';
import { http, pathId } from './envelope';
import type {
  Achievement, AuthorCard, Challenge, ChallengeDetail, Collection, Collections, Comment, CommentsPage, CommunityEvent, CommunityProfile,
  CommunitySettings, CursorPage, Highlight, HighlightSummary, MusicLibrary, NewChallenge, NewEvent, NewPost, NewStory, NumberPage, PersonRow,
  Post, PostEdit, PostKind, ProfileTab, ReportReason, ReportTarget, SearchResults, Story, StoryViewers, TrayItem, WorkoutCard,
} from './communityTypes';

export * from './communityTypes';

export type FeedTab = 'for_you' | 'following';
export type EventsTab = 'upcoming' | 'nearby' | 'going' | 'hosting' | 'past';
export type ChallengesTab = 'active' | 'joined' | 'official' | 'mine';
export type SearchType = 'all' | 'people' | 'posts' | 'events' | 'challenges';

const P = '/community';
const patch = async <T,>(url: string, body: unknown) => (await api.patch<{ data: T }>(url, body)).data.data;
/** POST to switch on, DELETE to switch off. */
const toggle = <T,>(url: string, on: boolean) => (on ? http.post<T>(url) : http.delete<T>(url));

/** Community mode (same API as the app). */
export const communityApi = {
  feed: (tab: FeedTab, cursor?: string | null) => http.get<CursorPage<Post>>(`${P}/feed`, { params: { tab, ...(cursor ? { cursor } : {}) } }),
  post: (id: string) => http.get<Post>(`${P}/posts/${pathId(id)}`),
  createPost: (body: NewPost) => http.post<Post>(`${P}/posts`, body),
  deletePost: (id: string) => http.delete<{ id: string }>(`${P}/posts/${pathId(id)}`),
  like: (id: string) => http.post<{ like_count: number; liked: boolean }>(`${P}/posts/${pathId(id)}/like`),
  unlike: (id: string) => http.delete<{ like_count: number; liked: boolean }>(`${P}/posts/${pathId(id)}/like`),
  share: (id: string) => http.post<{ url: string }>(`${P}/posts/${pathId(id)}/share`),
  comments: (id: string, cursor?: string | null, hidden = false) =>
    http.get<CommentsPage>(`${P}/posts/${pathId(id)}/comments`, { params: { ...(cursor ? { cursor } : {}), ...(hidden ? { hidden: true } : {}) } }),
  comment: (id: string, text: string, parentId?: string | null) =>
    http.post<Comment>(`${P}/posts/${pathId(id)}/comments`, { text, ...(parentId ? { parent_id: parentId } : {}) }),
  deleteComment: (id: string) => http.delete<{ id: string }>(`${P}/comments/${pathId(id)}`),
  presign: (content_type: string, size?: number) =>
    http.post<{ upload_url: string; url: string; type: 'image' | 'video'; content_type: string; max_bytes: number }>(`${P}/media/presign`, { content_type, size }),

  profile: (id: string) => http.get<CommunityProfile>(`${P}/users/${pathId(id)}`),
  userPosts: (id: string, kind?: PostKind | null, cursor?: string | null, tab: ProfileTab = 'posts') =>
    http.get<CursorPage<Post>>(`${P}/users/${pathId(id)}/posts`, { params: { tab, ...(kind ? { kind } : {}), ...(cursor ? { cursor } : {}) } }),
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

  // v2: posts
  editPost: (id: string, body: PostEdit) => http.patch<Post>(`${P}/posts/${pathId(id)}`, body),
  pin: (id: string, on: boolean) => toggle<{ pinned: boolean }>(`${P}/posts/${pathId(id)}/pin`, on),
  archive: (id: string, on: boolean) => toggle<{ archived: boolean }>(`${P}/posts/${pathId(id)}/archive`, on),
  archived: (cursor?: string | null) => http.get<CursorPage<Post>>(`${P}/archive`, { params: cursor ? { cursor } : {} }),
  approveTag: (id: string) => http.post<Post>(`${P}/posts/${pathId(id)}/tag/approve`),
  removeMyTag: (id: string) => http.delete<{ tagged: boolean }>(`${P}/posts/${pathId(id)}/tag`),
  pendingTags: () => http.get<{ items: Post[] }>(`${P}/tags/pending`),
  collabAnswer: (id: string, accept: boolean) => http.post<{ status: string }>(`${P}/collabs/${pathId(id)}/${accept ? 'accept' : 'decline'}`),
  collabInvites: () => http.get<{ items: Post[] }>(`${P}/collabs/invites`),
  recentWorkouts: () => http.get<{ items: WorkoutCard[] }>(`${P}/workouts/recent`),
  places: (q: string) => http.get<{ items: { gym_id: string; name: string; city: string | null }[] }>(`${P}/places`, { params: { q } }),
  music: (params: { category?: string; q?: string } = {}) => http.get<MusicLibrary>(`${P}/music`, { params }),

  // v2: saves
  save: (id: string, collectionId?: string | null) =>
    http.post<{ saved: boolean; collection_id: string | null }>(`${P}/posts/${pathId(id)}/save`, collectionId ? { collection_id: collectionId } : {}),
  unsave: (id: string) => http.delete<{ saved: boolean }>(`${P}/posts/${pathId(id)}/save`),
  saved: (collectionId?: string | null, cursor?: string | null) =>
    http.get<CursorPage<Post>>(`${P}/saved`, { params: { ...(collectionId ? { collection_id: collectionId } : {}), ...(cursor ? { cursor } : {}) } }),
  collections: () => http.get<Collections>(`${P}/collections`),
  createCollection: (name: string) => http.post<Collection>(`${P}/collections`, { name }),
  renameCollection: (id: string, name: string) => http.patch<Collection>(`${P}/collections/${pathId(id)}`, { name }),
  deleteCollection: (id: string) => http.delete<{ deleted: boolean }>(`${P}/collections/${pathId(id)}`),

  // v2: comments
  editComment: (id: string, text: string) => http.patch<Comment>(`${P}/comments/${pathId(id)}`, { text }),
  likeComment: (id: string, on: boolean) => toggle<{ like_count: number; liked: boolean }>(`${P}/comments/${pathId(id)}/like`, on),
  pinComment: (id: string, on: boolean) => toggle<{ pinned: boolean }>(`${P}/comments/${pathId(id)}/pin`, on),
  showComment: (id: string) => http.post<Comment>(`${P}/comments/${pathId(id)}/show`),

  // v2: privacy
  settings: () => http.get<CommunitySettings>(`${P}/settings`),
  updateSettings: (body: Partial<CommunitySettings>) => http.patch<CommunitySettings>(`${P}/settings`, body),
  followRequests: () => http.get<{ items: PersonRow[] }>(`${P}/follow-requests`),
  answerRequest: (id: string, approve: boolean) => http.post<{ approved: boolean }>(`${P}/follow-requests/${pathId(id)}/${approve ? 'approve' : 'decline'}`),
  removeFollower: (id: string) => http.delete<{ removed: boolean }>(`${P}/followers/${pathId(id)}`),
  circle: () => http.get<{ items: PersonRow[] }>(`${P}/close-friends`),
  setCircle: (id: string, on: boolean) => toggle<{ in_circle: boolean }>(`${P}/close-friends/${pathId(id)}`, on),
  mutes: () => http.get<{ items: PersonRow[] }>(`${P}/mutes`),
  mute: (id: string, posts: boolean, stories: boolean) => http.put<{ posts: boolean; stories: boolean }>(`${P}/mutes/${pathId(id)}`, { posts, stories }),
  unmute: (id: string) => http.delete<{ posts: boolean }>(`${P}/mutes/${pathId(id)}`),
  restricts: () => http.get<{ items: PersonRow[] }>(`${P}/restricts`),
  setRestrict: (id: string, on: boolean) => toggle<{ restricted: boolean }>(`${P}/restricts/${pathId(id)}`, on),

  // v2: stories and highlights
  createStory: (body: NewStory) => http.post<Story>(`${P}/stories`, body),
  tray: () => http.get<{ items: TrayItem[] }>(`${P}/stories/tray`),
  userStories: (id: string) => http.get<{ items: Story[] }>(`${P}/users/${pathId(id)}/stories`),
  story: (id: string) => http.get<Story>(`${P}/stories/${pathId(id)}`),
  deleteStory: (id: string) => http.delete<{ deleted: boolean }>(`${P}/stories/${pathId(id)}`),
  viewStory: (id: string) => http.post<{ seen: boolean }>(`${P}/stories/${pathId(id)}/view`),
  reactStory: (id: string, emoji: string) => http.post<{ reaction: string }>(`${P}/stories/${pathId(id)}/react`, { emoji }),
  replyStory: (id: string, text: string) => http.post<{ id: string }>(`${P}/stories/${pathId(id)}/reply`, { text }),
  answerStory: (id: string, sticker_id: string, answer: { option_index?: number; text?: string }) =>
    http.post<Story>(`${P}/stories/${pathId(id)}/answer`, { sticker_id, ...answer }),
  storyViewers: (id: string) => http.get<StoryViewers>(`${P}/stories/${pathId(id)}/viewers`),
  storyArchive: (cursor?: string | null) => http.get<CursorPage<Story>>(`${P}/stories/archive`, { params: cursor ? { cursor } : {} }),
  highlights: (id: string) => http.get<{ items: HighlightSummary[] }>(`${P}/users/${pathId(id)}/highlights`),
  highlight: (id: string) => http.get<Highlight>(`${P}/highlights/${pathId(id)}`),
  createHighlight: (body: { title: string; story_ids: string[]; cover_url?: string | null }) => http.post<Highlight>(`${P}/highlights`, body),
  updateHighlight: (id: string, body: { title?: string; story_ids?: string[]; cover_url?: string | null }) => http.patch<Highlight>(`${P}/highlights/${pathId(id)}`, body),
  deleteHighlight: (id: string) => http.delete<{ deleted: boolean }>(`${P}/highlights/${pathId(id)}`),
};
