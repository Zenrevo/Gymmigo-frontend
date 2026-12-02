/** Community mode (backend: /api/v1/community). */

export type PostKind = 'post' | 'achievement' | 'transformation' | 'challenge' | 'event' | 'group_run';
export type Visibility = 'public' | 'followers';

export type MediaItem = {
  url: string;
  type: 'image' | 'video';
  w?: number;
  h?: number;
  duration_s?: number;
  thumb_url?: string;
  label?: 'before' | 'after';
  taken_on?: string;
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
  like_count: number;
  comment_count: number;
  share_count: number;
  liked_by_me: boolean;
  is_mine: boolean;
  created_at: string;
  /** First page of For you: a boosted post from an official account or your city. */
  suggested?: boolean;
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
};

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
};

export type SearchResults = {
  q: string;
  people?: AuthorCard[];
  posts?: Post[];
  events?: CommunityEvent[];
  challenges?: Challenge[];
  next_cursor?: string | null;
};

export type Achievement = { key: string; title: string; body: string; stat: { value: number | null; unit?: string } | null; challenge_id?: string };

export type NewPost = {
  kind: 'post' | 'achievement' | 'transformation';
  text: string;
  media: MediaItem[];
  visibility?: Visibility;
  details?: Record<string, unknown>;
};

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
export type ReportTarget = 'post' | 'comment' | 'event' | 'challenge' | 'user';
