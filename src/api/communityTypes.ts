import type { SocialAccount, SocialProvider } from '../features/fitcard/universalCard';
/** Community mode (backend: /api/v1/community). */

export type PostKind = 'post' | 'achievement' | 'transformation' | 'challenge' | 'event' | 'group_run';
export type Visibility = 'public' | 'followers' | 'close_friends';
export type CommentPolicy = 'everyone' | 'followers' | 'off';
export type FollowStatus = 'following' | 'requested' | 'none';

export type MediaItem = {
  url: string;
  type: 'image' | 'video';
  w?: number;
  h?: number;
  duration_s?: number;
  thumb_url?: string;
  label?: 'before' | 'after';
  taken_on?: string;
  /** Alt text read by screen readers. */
  alt?: string;
};

export type AuthorCard = {
  user_id: string;
  name: string;
  username: string | null;
  avatar_url: string | null;
  city: string | null;
  official: boolean;
  is_following: boolean;
  is_me: boolean;
};

/** A person tagged on a photo; x and y are 0..1 on that photo (null for text-only posts). */
export type PeopleTag = { user_id: string; media_index: number; x: number | null; y: number | null; pending: boolean; user?: AuthorCard };
export type PostLocation = { gym_id?: string; name: string; city?: string };
export type SongLink = { provider: string; url: string; title?: string; artist?: string };
export type PostMusic = {
  start_s: number;
  track_id?: string;
  title?: string;
  artist?: string;
  url?: string;
  cover_url?: string | null;
  duration_s?: number;
  category?: string;
  bpm?: number | null;
  link?: SongLink;
};
/** Stats card from the member's own log, run or gym visit (built by the server). */
export type WorkoutCard = {
  source: 'log' | 'run' | 'checkin';
  id: string;
  kind: string;
  title: string;
  date?: string;
  type?: string;
  minutes?: number;
  distance_km?: number;
  kcal?: number;
  kcal_burned?: number;
  protein_g?: number;
  pace_s_per_km?: number;
  gym_name?: string;
  intensity?: string;
};
export type Mention = { username: string; user_id: string };

export type EventKind = 'group_run' | 'class' | 'meetup' | 'race' | 'other';
export type RsvpStatus = 'going' | 'waitlist' | 'checked_in';

export type CommunityEvent = {
  type: 'event';
  id: string;
  kind: EventKind;
  title: string;
  description: string;
  cover_url: string | null;
  starts_at: string;
  ends_at: string | null;
  venue_name: string | null;
  lat: number | null;
  lng: number | null;
  city: string | null;
  capacity: number | null;
  going_count: number;
  waitlist_count: number;
  spots_left: number | null;
  status: 'scheduled' | 'cancelled' | 'done';
  state: 'upcoming' | 'live' | 'done' | 'cancelled';
  official: boolean;
  host: AuthorCard | null;
  is_host: boolean;
  my_status: RsvpStatus | null;
  run_room_id: string | null;
  can_start_run: boolean;
};

export type Metric = 'checkins' | 'workouts' | 'active_minutes' | 'distance_km' | 'steps' | 'logs' | 'custom';

export type Challenge = {
  type: 'challenge';
  id: string;
  title: string;
  description: string;
  cover_url: string | null;
  metric: Metric;
  unit: string;
  target: number;
  starts_on: string;
  ends_on: string;
  state: 'upcoming' | 'live' | 'ended' | 'cancelled';
  days_left: number;
  participants: number;
  official: boolean;
  creator: Partial<AuthorCard> & { name: string; official: boolean };
  is_creator: boolean;
  joined: boolean;
  my_progress: number | null;
  completed: boolean;
  ticked_today: boolean;
};

export type LeaderRow = AuthorCard & { rank: number; progress: number; completed: boolean };
export type ChallengeDetail = Challenge & { just_completed: boolean; leaderboard: { items: LeaderRow[]; my_rank: number | null } };

export type Post = {
  id: string;
  kind: PostKind;
  author: AuthorCard;
  text: string;
  tags: string[];
  media: MediaItem[];
  visibility: Visibility;
  official: boolean;
  city: string | null;
  details: { title?: string; key?: string; stat?: { value: number | null; unit?: string } | null; weeks?: number; weight_change_kg?: number; note?: string } | null;
  ref_type: 'event' | 'challenge' | null;
  ref_id: string | null;
  ref: CommunityEvent | Challenge | null;
  /** null when the author hid like counts (or you turned like counts off). */
  like_count: number | null;
  likes_hidden?: boolean;
  comment_count: number;
  share_count: number;
  liked_by_me: boolean;
  is_mine: boolean;
  created_at: string;
  /** First page of For you: a boosted post from an official account or your city. */
  suggested?: boolean;
  edited?: boolean;
  edited_at?: string | null;
  location?: PostLocation | null;
  music?: PostMusic | null;
  workout?: WorkoutCard | null;
  comment_policy?: CommentPolicy;
  can_comment?: boolean;
  pinned?: boolean;
  archived?: boolean;
  saved_by_me?: boolean;
  collection_id?: string | null;
  people_tags?: PeopleTag[];
  collaborators?: AuthorCard[];
  /** You were invited (status) or you invited someone who hasn't answered (user_id). */
  collab_invite?: { status: 'invited' | 'accepted' | 'declined'; user_id?: string } | null;
  mentions?: Mention[];
};

export type CursorPage<T> = { items: T[]; next_cursor: string | null };
export type NumberPage<T> = { items: T[]; page: number; has_more: boolean };

export type Comment = {
  id: string;
  post_id: string;
  parent_id: string | null;
  author: AuthorCard;
  text: string;
  is_mine: boolean;
  can_delete: boolean;
  created_at: string;
  like_count?: number;
  liked_by_me?: boolean;
  pinned?: boolean;
  edited?: boolean;
  can_edit?: boolean;
  can_pin?: boolean;
  /** Hidden from others: Hidden Words / body-shaming filter, or you were restricted. */
  filtered?: 'hidden_words' | 'restricted' | null;
  mentions?: Mention[];
};

export type CommentsPage = CursorPage<Comment> & { hidden_count?: number; comment_policy?: CommentPolicy };

export type CommunityProfile = {
  user_id: string;
  name: string;
  username: string | null;
  avatar_url: string | null;
  city: string | null;
  is_following: boolean;
  follows_you: boolean;
  followers_count: number;
  following_count: number;
  runs_count: number;
  total_distance_meters: number;
  official: boolean;
  is_me: boolean;
  posts_count: number;
  transformations_count: number;
  achievements_count: number;
  blocked_by_me: boolean;
  hosting: number;
  challenges_active: number;
  bio?: string | null;
  links?: { title: string; url: string }[];
  category?: string | null;
  pronouns?: string | null;
  is_private?: boolean;
  follow_status?: FollowStatus;
  /** Private account you don't follow: only the header shows. */
  locked?: boolean;
  stats?: { key: string; label: string; value: string }[];
  highlights?: HighlightSummary[];
  story?: { count: number; has_unseen: boolean; close_friends: boolean } | null;
  in_my_circle?: boolean;
  muted?: { posts: boolean; stories: boolean };
  restricted?: boolean;
  pending_requests?: number;
  /** Accounts on other apps (the same ones on the Fitness Profile and the Universal Fitness Card). */
  social?: SocialAccount[];
  fitness_card_code?: string | null;
};

export type ProfileTab = 'posts' | 'progress' | 'tagged';

// ─── Privacy settings ─────────────────────────────────────────────────────
export type AudienceRule = 'everyone' | 'following' | 'no_one';
export type CommunitySettings = {
  is_private: boolean;
  bio: string | null;
  links: { title: string; url: string }[];
  category: string | null;
  pronouns: string | null;
  stats_showcase: string[];
  tags_from: AudienceRule;
  approve_tags: boolean;
  mentions_from: AudienceRule;
  default_comment_policy: CommentPolicy;
  hide_like_counts: boolean;
  hidden_words: string[];
  filter_body_shaming: boolean;
  pending_requests?: number;
  social_handles?: Partial<Record<SocialProvider, string>>;
  options?: { categories: string[]; stats: string[]; audience: AudienceRule[]; comment_policies: CommentPolicy[]; social?: { provider: SocialProvider; label: string }[] };
};
export type PersonRow = AuthorCard & { requested_at?: string; posts?: boolean; stories?: boolean };

// ─── Saves ────────────────────────────────────────────────────────────────
export type Collection = { id: string; name: string; count: number; cover_url: string | null };
export type Collections = { all: { count: number; cover_url: string | null }; items: Collection[] };

// ─── Music ────────────────────────────────────────────────────────────────
export type Track = { id: string; title: string; artist: string; category: string; bpm: number | null; duration_s: number; url: string; cover_url: string | null };
export type MusicLibrary = { items: Track[]; categories: string[]; link_providers: string[] };
export type PostMusicInput = { track_id?: string; start_s?: number; link?: { url: string; title?: string; artist?: string } };

// ─── Stories ──────────────────────────────────────────────────────────────
export type StickerType = 'text' | 'poll' | 'question' | 'workout' | 'countdown' | 'challenge' | 'mention' | 'gym' | 'hashtag';
export type PollResult = { option: string; votes: number; percent: number };
export type Sticker = {
  id: string;
  type: StickerType;
  x: number;
  y: number;
  scale?: number;
  rotation?: number;
  text?: string;
  color?: string;
  style?: 'classic' | 'bold' | 'neon' | 'typewriter';
  question?: string;
  options?: string[];
  my_vote?: number | null;
  results?: PollResult[];
  prompt?: string;
  my_answer?: string | null;
  title?: string;
  ends_at?: string;
  ends_on?: string;
  event_id?: string;
  challenge_id?: string;
  user_id?: string;
  name?: string;
  username?: string | null;
  gym_id?: string | null;
  tag?: string;
  card?: WorkoutCard;
};
export type NewSticker = Partial<Omit<Sticker, 'id' | 'results' | 'my_vote' | 'my_answer'>> & { type: StickerType; source?: string; source_id?: string };
export type Story = {
  id: string;
  author: AuthorCard;
  media: MediaItem;
  stickers: Sticker[];
  music: PostMusic | null;
  audience: 'everyone' | 'close_friends';
  created_at: string;
  expires_at: string;
  expired: boolean;
  seen: boolean;
  my_reaction: string | null;
  is_mine: boolean;
  view_count: number | null;
};
export type TrayItem = { author: AuthorCard; latest_at: string | null; count: number; has_unseen: boolean; close_friends: boolean; is_me: boolean };
export type HighlightSummary = { id: string; title: string; cover_url: string | null; count: number };
export type Highlight = HighlightSummary & { user_id: string; is_mine: boolean; stories: Story[] };
export type StoryViewers = {
  view_count: number;
  viewers: { user: AuthorCard; reaction: string | null; seen_at: string }[];
  replies: { id: string; user: AuthorCard; text: string; created_at: string }[];
  answers: Record<string, { user: AuthorCard; option_index: number | null; text: string | null }[]>;
  polls: Record<string, PollResult[]>;
};
export type NewStory = { media: MediaItem; stickers?: NewSticker[]; music?: PostMusicInput | null; audience?: 'everyone' | 'close_friends' };

export type SearchResults = {
  q: string;
  people?: AuthorCard[];
  posts?: Post[];
  events?: CommunityEvent[];
  challenges?: Challenge[];
  next_cursor?: string | null;
};

export type Achievement = { key: string; title: string; body: string; stat: { value: number | null; unit?: string } | null; challenge_id?: string };

export type PeopleTagInput = { user_id: string; media_index: number; x?: number | null; y?: number | null };
export type NewPost = {
  kind: 'post' | 'achievement' | 'transformation';
  text: string;
  media: MediaItem[];
  visibility?: Visibility;
  details?: Record<string, unknown>;
  people_tags?: PeopleTagInput[];
  location?: { gym_id?: string; name?: string } | null;
  music?: PostMusicInput | null;
  workout?: { source: WorkoutCard['source']; id: string } | null;
  comment_policy?: CommentPolicy;
  hide_likes?: boolean;
  collab_user_id?: string | null;
};
export type PostEdit = Partial<Omit<NewPost, 'kind' | 'details' | 'collab_user_id'>>;

export type NewEvent = {
  kind: EventKind;
  title: string;
  description?: string;
  starts_at: string;
  ends_at?: string | null;
  venue_name?: string;
  city?: string;
  lat?: number | null;
  lng?: number | null;
  capacity?: number | null;
  cover_url?: string | null;
  post_text?: string;
};

export type NewChallenge = {
  title: string;
  description?: string;
  metric: Metric;
  target: number;
  starts_on: string;
  ends_on: string;
  cover_url?: string | null;
  post_text?: string;
};

export type ReportReason = 'spam' | 'harassment' | 'nudity' | 'violence' | 'self_harm' | 'misinformation' | 'other';
export type ReportTarget = 'post' | 'comment' | 'event' | 'challenge' | 'user' | 'story';
