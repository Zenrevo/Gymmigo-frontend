import { describe, expect, it } from 'vitest';
import {
  countLabel,
  handlesPatch,
  handleText,
  imageModel,
  memberSinceText,
  roleLine,
  sectionsFor,
  sharePageUrl,
  themeOf,
  wrapText,
  type UniversalCard,
} from '../universalCard';

const cat = (c?: string | null) => (c === 'lifter' ? 'Lifter' : null);

const card = (over: Partial<UniversalCard> = {}): UniversalCard => ({
  fitness_card: {
    card_code: 'AB12CD',
    share_url: 'https://gymmigo.in/fitness-card/AB12CD',
    qr_payload: 'gymmigo:fitness-card:AB12CD',
    view_count: 3,
    share_text: 'x',
    whatsapp_url: 'https://wa.me/?text=x',
    theme: 'ocean',
  },
  person: {
    user_id: 'u1',
    name: 'Priya Sharma',
    username: 'priya.lifts',
    avatar_url: null,
    category: 'lifter',
    pronouns: 'she/her',
    bio: null,
    city: 'Pune',
    member_since: '2024-11-01',
    role: 'member',
    roles: ['user'],
    phone_verified: true,
  },
  stats: [
    { key: 'streak', label: 'Streak', value: '12 days' },
    { key: 'checkins', label: 'Gym sessions', value: '120' },
    { key: 'workouts_30d', label: 'Workout days (30d)', value: '14' },
    { key: 'longest_run_km', label: 'Longest run', value: '21.1 km' },
  ],
  badges: [
    { key: 'sessions', label: '100 sessions', icon: 'dumbbell' },
    { key: 'streak', label: 'Week streak', icon: 'flame' },
    { key: 'longest_run', label: 'Half marathoner', icon: 'footprints' },
    { key: 'run_total', label: '100 km club', icon: 'route' },
    { key: 'loyal', label: '2 years strong', icon: 'calendar-check' },
  ],
  home_gym: { id: 'g1', name: 'Iron House', city: 'Pune', verified: true },
  achievements: [],
  trainer: null,
  gyms: [],
  social: {
    accounts: [
      { provider: 'instagram', label: 'Instagram', handle: 'priya.lifts', url: 'https://www.instagram.com/priya.lifts' },
      { provider: 'strava', label: 'Strava', handle: '123', url: 'https://www.strava.com/athletes/123' },
    ],
    links: [],
  },
  community: { username: 'priya.lifts', followers: 1520, following: 80, posts: 42, is_private: false, path: '/app/community/u/u1' },
  is_owner: false,
  ...over,
});

describe('Universal Fitness Card', () => {
  it('falls back to the default colour for unknown themes', () => {
    expect(themeOf('ocean').label).toBe('Ocean');
    expect(themeOf('pink').label).toBe('Ember');
    expect(themeOf(null).label).toBe('Ember');
  });

  it('offers coaching and gym sections only to trainers and owners', () => {
    expect(sectionsFor(['user'])).not.toContain('trainer');
    expect(sectionsFor(['user'])).not.toContain('gyms');
    expect(sectionsFor(['user', 'trainer'])).toContain('trainer');
    expect(sectionsFor(['user', 'gym_owner'])).toContain('gyms');
    expect(sectionsFor(['user'])).toEqual(['bio', 'city', 'stats', 'gym', 'badges', 'achievements', 'social', 'community']);
  });

  it('sends only changed handles, with empty strings for removals', () => {
    expect(handlesPatch({ instagram: 'a', strava: '1' }, { instagram: 'a', strava: '', youtube: ' @b ' })).toEqual({ strava: '', youtube: '@b' });
    expect(handlesPatch({ instagram: 'a' }, { instagram: 'a ' })).toEqual({});
  });

  it('pluralises counts', () => {
    expect(countLabel(1, 'follower')).toBe('1 follower');
    expect(countLabel(0, 'post')).toBe('0 posts');
    expect(countLabel(1520, 'follower')).toBe('1.5k followers');
  });

  it('formats handles per app', () => {
    expect(handleText({ provider: 'instagram', handle: 'priya' })).toBe('@priya');
    expect(handleText({ provider: 'strava', handle: '123' })).toBe('123');
    expect(handleText({ provider: 'linkedin', handle: 'arjun' })).toBe('arjun');
  });

  it('builds the role line and member-since text', () => {
    expect(roleLine(card(), cat)).toBe('Member · Lifter · she/her');
    expect(roleLine(card({ person: { ...card().person, role: 'trainer', category: null, pronouns: null } }), cat)).toBe('Coach');
    expect(memberSinceText('2024-11-01')).toMatch(/Nov.*2024/);
    expect(memberSinceText(null)).toBeNull();
    expect(memberSinceText('garbage')).toBeNull();
  });

  it('share link uses this site', () => {
    expect(sharePageUrl(card(), 'https://www.gymmigo.in/')).toBe('https://www.gymmigo.in/fitness-card/AB12CD');
  });

  it('image model keeps to public data and caps each row', () => {
    const m = imageModel(card(), cat);
    expect(m.theme.label).toBe('Ocean');
    expect(m.handle).toBe('@priya.lifts');
    expect(m.place).toBe('Iron House · Pune');
    expect(m.stats).toHaveLength(4);
    expect(m.badges).toEqual(['100 sessions', 'Week streak', 'Half marathoner', '100 km club']);
    expect(m.socials).toEqual(['Instagram @priya.lifts', 'Strava 123']);
    expect(m.community).toBe('1.5k followers · 42 posts on Gymmigo');
    expect(m.footer).toBe('gymmigo.in/fitness-card/AB12CD');
    // Hidden sections arrive empty from the server and stay off the image.
    const hidden = imageModel(card({ stats: [], badges: [], community: null, home_gym: null, social: { accounts: [], links: [] } }), cat);
    expect([hidden.stats, hidden.badges, hidden.socials, hidden.community]).toEqual([[], [], [], null]);
    expect(hidden.place).toBe('Pune');
  });

  it('trainer and owner images lead with clients, rating and gyms', () => {
    const trainer = card({
      person: { ...card().person, role: 'trainer', roles: ['user', 'trainer'] },
      trainer: { trainer_id: 't', verified: true, experience_years: 5, specializations: [], certifications: [], rating: 4.8, rating_count: 20, clients: 64, sessions: 900, languages: [] },
    });
    expect(imageModel(trainer, cat).stats.map(s => s.key)).toEqual(['clients', 'rating', 'streak', 'checkins']);
    const owner = card({ person: { ...card().person, role: 'gym_owner' }, gyms: [{ id: 'g', name: 'Iron House', verified: true }], home_gym: null });
    expect(imageModel(owner, cat).stats[0]).toEqual({ key: 'gyms', label: 'Gym', value: '1' });
    expect(imageModel(owner, cat).place).toBe('Iron House · Pune');
  });

  it('wraps text and ellipsises past the line limit', () => {
    const measure = (s: string) => s.length * 10;
    expect(wrapText('one two three', 80, measure)).toEqual(['one two', 'three']);
    expect(wrapText('aaaa bbbb cccc dddd', 40, measure, 2)).toEqual(['aaaa', 'bbb…']);
    expect(wrapText('', 100, measure)).toEqual([]);
  });
});
