// The explainer's storyboard. Every claim matches the product (see src/pages/Public/productFacts.ts in the site).
export type Beat =
  | { kind: 'title'; id: string; secs: number; eyebrow?: string; title: string; sub?: string }
  | { kind: 'screen'; id: string; secs: number; chapter: string; title: string; points: string[]; shot: string }
  | { kind: 'pricing'; id: string; secs: number }
  | { kind: 'cta'; id: string; secs: number };

export const BEATS: Beat[] = [
  { kind: 'title', id: 'intro', secs: 8, eyebrow: 'Gymmigo', title: 'One platform for gyms, members and trainers.', sub: 'Free for every gym in India.' },

  { kind: 'screen', id: 'm-home', secs: 6, chapter: 'For members', title: 'Your gym and your training, in one app', points: ['Today’s plan, streak and check-ins', 'Set your goal and Migo builds around it'], shot: 'member-home' },
  { kind: 'screen', id: 'm-gym', secs: 6, chapter: 'For members', title: 'Find a gym and join in a few taps', points: ['Passes, equipment and how busy it is now', 'Pay online or at the desk'], shot: 'member-gym' },
  { kind: 'screen', id: 'm-ms', secs: 6, chapter: 'For members', title: 'Memberships you can see and renew', points: ['Days left on every pass', 'Renew online in seconds'], shot: 'member-memberships' },
  { kind: 'screen', id: 'm-migo', secs: 6, chapter: 'For members', title: 'Migo, an AI coach that knows you', points: ['Ask about training, meals or your week', 'Plans reach your calendar only after you approve'], shot: 'member-migo' },
  { kind: 'screen', id: 'm-comm', secs: 6, chapter: 'For members', title: 'A community that trains together', points: ['Posts, stories, challenges and events', 'Share runs and progress with your gym'], shot: 'member-community' },

  { kind: 'screen', id: 'o-home', secs: 6.5, chapter: 'For gym owners', title: 'Every gym at a glance', points: ['Members, revenue and occupancy', 'One gym or several branches'], shot: 'owner-dashboard' },
  { kind: 'screen', id: 'o-mem', secs: 6.5, chapter: 'For gym owners', title: 'Members, renewals and check-ins', points: ['Import from Excel on day one', 'See who is in the gym right now'], shot: 'owner-members' },
  { kind: 'screen', id: 'o-money', secs: 6.5, chapter: 'For gym owners', title: 'GST invoices and dues that chase themselves', points: ['Part payments, cash, UPI or online', 'Automatic reminders on WhatsApp and in the app'], shot: 'owner-invoices' },
  { kind: 'screen', id: 'o-pos', secs: 6.5, chapter: 'For gym owners', title: 'Sell at the desk', points: ['Supplements, merch and day passes', 'Stock tracked with GST on every bill'], shot: 'owner-pos' },

  { kind: 'screen', id: 't-home', secs: 6, chapter: 'For trainers', title: 'Run your coaching business', points: ['Today’s sessions, earnings and cash due', 'A verified profile members can book'], shot: 'trainer-dashboard' },
  { kind: 'screen', id: 't-pkg', secs: 6, chapter: 'For trainers', title: 'Packages members can book', points: ['Session packs with your own prices', 'Paid online or in cash'], shot: 'trainer-packages-web' },

  { kind: 'pricing', id: 'pricing', secs: 12 },
  { kind: 'cta', id: 'cta', secs: 6 },
];

export const FPS = 30;
export const totalFrames = (scale = 1) => BEATS.reduce((n, b) => n + Math.round(b.secs * scale * FPS), 0);
