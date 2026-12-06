import type { ShotName } from '../../components/marketing/Shot';
import { PRICING } from './productFacts';

export const SHOP_URL = 'https://shop.gymmigo.in';
export const WHATSAPP_PHONE = '917208221615';
export const CONTACT_EMAIL = 'official.zenrevo@gmail.com';
export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=in.zenrevo.gymmigo';

export type LeadRole = 'member' | 'owner' | 'trainer' | 'pricing' | 'general';

export type Faq = { question: string; answer: string };

export const homeFaqs: Faq[] = [
  {
    question: 'How much does Gymmigo cost?',
    answer:
      `Nothing for members and trainers. Gyms use the full platform free too: there is a one-time setup deposit of ${PRICING.setupDeposit}, refunded when your contract ends, and a ${PRICING.onlineFee} fee only on payments members make online. Payments taken at your desk carry no fee.`,
  },
  {
    question: 'Who is Gymmigo for?',
    answer:
      'Three people at once. Gym owners run memberships, billing, check-ins and staff from it. Members use the app to join, check in, train, run, talk to Migo and share progress. Trainers sell packages and manage clients. Everyone sees the same memberships and sessions, so nothing is typed twice.',
  },
  {
    question: 'Which cities is it in?',
    answer:
      'Gymmigo works anywhere in India. What you see in Explore depends on which partner gyms are listed near you. Runs, the Run Club, Migo and plans work wherever you are.',
  },
  {
    question: 'Does it work with my watch?',
    answer:
      "Optionally. Gymmigo reads heart rate, steps and calories from Health Connect on Android and Apple Health on iPhone, so it works with watches whose app syncs there (Samsung, Fitbit, Garmin, Amazfit and others). Some budget watch apps don't sync. Live heart rate during a run isn't supported yet. GPS runs never need a watch.",
  },
  {
    question: 'Who can see where I run?',
    answer:
      "Only people in the same room or the Run Club see your live position, and the first and last 200 m of your route are hidden from them, so your home stays private. Share links show a trimmed route too. You can leave a room or delete your account at any time.",
  },
  {
    question: 'Can I use it in a browser?',
    answer:
      'Yes. Sign in on the web to see your home, plans, calendar, Migo, gyms and runs. Recording a GPS run needs the phone app, because browsers stop tracking when the screen locks.',
  },
  {
    question: 'Is there an iPhone app?',
    answer: 'The iPhone app is in testing and coming soon. The Android app is on Google Play now, and the web app works on any phone.',
  },
];

export type RolePage = {
  slug: 'members' | 'gym-owners' | 'trainers';
  leadRole: LeadRole;
  eyebrow: string;
  title: string;
  lead: string;
  primary: { label: string; to: 'app' | 'lead' };
  secondary?: { label: string; to: 'lead' | 'pricing' | 'store' };
  hero: [ShotName, ShotName];
  heroAlt: [string, string];
  sections: Array<{ title: string; body: string; points: string[]; shot: ShotName; alt: string }>;
  steps: Array<{ title: string; body: string }>;
  faqs: Faq[];
  note?: string;
};

export const rolePages: Record<RolePage['slug'], RolePage> = {
  members: {
    slug: 'members',
    leadRole: 'member',
    eyebrow: 'For members',
    title: 'Your gym, your runs and your plan, in one app.',
    lead: 'Find a gym near you, join and pay in the app, check in with a QR code, follow a plan Migo drafts for you, run with friends and share your progress. Free for members.',
    primary: { label: 'Open the web app', to: 'app' },
    secondary: { label: 'Get it on Google Play', to: 'store' },
    hero: ['sports-home', 'gym-profile'],
    heroAlt: ['Sports home: weekly distance, active time and the Run Club', 'Iron Haus Fitness gym page with passes, facilities and live occupancy'],
    sections: [
      {
        title: 'Pick a gym the way you pick a café.',
        body: 'Explore shows partner gyms around you with passes, facilities, reviews and how crowded it is right now.',
        points: ['Compare monthly, quarterly and day passes', 'See live occupancy before you leave home', 'Pay online in the app, or pick a plan and pay at the desk'],
        shot: 'find-gyms',
        alt: 'Explore screen listing gyms near Andheri East with filters',
      },
      {
        title: 'Check in, and the rest keeps itself.',
        body: 'Scan the QR code at the desk. Your visits, streak, bills and receipts update on their own, and your Fitness Card shows your stats, PRs and gym in one shareable card.',
        points: ['One QR identity for every partner gym', 'Bills, payments and receipts in one place', 'Share your Fitness Card or invite friends with your link'],
        shot: 'fitcard',
        alt: 'Fitness Card with QR code, Fitness ID and visit streak',
      },
      {
        title: 'A coach that asks before it plans.',
        body: 'Migo knows your goal, injuries and history. Ask about workouts, food or form, or have it draft a 7, 30, 45 or 90-day plan for you to approve.',
        points: ['Plans arrive as drafts you review, change or discard', 'Log each day as done, partly done or skipped', 'A daily reminder at the time you pick'],
        shot: 'plan-review',
        alt: 'Review screen for a 45-day lean muscle plan with phases and the first week',
      },
      {
        title: 'Run alone or with the whole city.',
        body: 'Record runs, walks and rides with GPS. Join the Gymmigo Run Club or make a room for friends and see everyone on one map.',
        points: ['Splits, pace and climb for every kilometre', 'Steps, heart rate and sleep from Health Connect or Apple Health', 'The start and end of your route stay hidden from others'],
        shot: 'run-together',
        alt: 'Live room map with four runners and a leaderboard',
      },
      {
        title: 'A community that trains.',
        body: 'Post workouts, progress photos and 24-hour stories. Tag your workout buddies and your gym, add a track, and keep it to close friends if you like.',
        points: ['Polls, workout stats and challenge stickers in stories', 'Private accounts, follow requests and Hidden Words', 'Save posts into collections like “Leg day ideas”'],
        shot: 'member-community',
        alt: 'Community feed with posts from gym members',
      },
    ],
    steps: [
      { title: 'Set your area', body: 'Choose where you train so Explore shows gyms near you.' },
      { title: 'Join a gym', body: 'Pick a pass and pay online, or pay at the desk.' },
      { title: 'Check in', body: 'Scan the QR at the desk on every visit.' },
      { title: 'Train and run', body: 'Follow your plan, log your days, join the Run Club.' },
    ],
    faqs: [
      { question: 'Do I need a gym membership to use Gymmigo?', answer: 'No. Runs, the Run Club, Migo and plans work without one. A membership adds check-ins, bookings and your gym’s bills and reminders.' },
      { question: 'Can I book a personal trainer?', answer: 'Yes. Trainer profiles show packages and prices. You book a package and schedule sessions in the app.' },
      ...homeFaqs.slice(2, 4),
    ],
  },
  'gym-owners': {
    slug: 'gym-owners',
    leadRole: 'owner',
    eyebrow: 'For gym owners',
    title: 'Run your gym from your phone, with the desk work done for you.',
    lead: `Memberships, check-ins, GST invoices, reminders, a desk POS, staff, trainers and online payments, for one gym or several. Free to use: a refundable ${PRICING.setupDeposit} setup deposit, and ${PRICING.onlineFee} only on online payments.`,
    primary: { label: 'List your gym', to: 'lead' },
    secondary: { label: 'See pricing', to: 'pricing' },
    hero: ['owner-home', 'owner-members'],
    heroAlt: ['Owner home with gyms, members, revenue and occupancy', 'Members list with active, pending and expired memberships'],
    sections: [
      {
        title: 'Every member, every plan, in one list.',
        body: 'Approve applications, renew, cancel and check members in or out. Import your existing members from Excel and export them any time.',
        points: ['Active, pending and expired at a glance', 'WhatsApp a member from their card', 'Manual check-in when someone forgets their phone'],
        shot: 'owner-members',
        alt: 'Members screen with check-out, accept and renew actions',
      },
      {
        title: 'Dues collect themselves.',
        body: 'GST invoices with part payments, automatic WhatsApp and push reminders before a membership ends and when a bill is overdue, a desk POS with stock, and online payments that land in your bank.',
        points: ['Reminders on the days you choose', `Members can pay online; ${PRICING.onlineFee} per online payment, nothing on desk payments`, 'Fitness Card sharing brings referral leads to your Leads tab'],
        shot: 'owner-invoices',
        alt: 'Money screen with GST settings, dues of ₹55,140 and overdue invoices',
      },
      {
        title: 'Know how the month is going.',
        body: 'Revenue, expenses, invoices and products for each gym, plus live occupancy so you know when the floor is busy.',
        points: ['Invoices with paid, pending and cancelled states', 'Expenses and products alongside memberships', 'Separate numbers for each branch'],
        shot: 'owner-analytics',
        alt: 'Gym analytics with money collected, dues and active members for the last 30 days',
      },
    ],
    steps: [
      { title: 'List your gym', body: 'Add your location, passes, facilities, photos and hours.' },
      { title: 'Bring members in', body: 'Import from Excel, enrol manually, or accept applications.' },
      { title: 'Run the floor', body: 'QR check-ins, staff roles and daily occupancy.' },
      { title: 'Keep them coming', body: 'Reminders, reviews and referral leads.' },
    ],
    note: `Free platform · ${PRICING.setupDeposit} refundable setup deposit · ${PRICING.onlineFee} on online payments only`,
    faqs: [
      { question: 'Can I import my existing members?', answer: 'Yes. Download the Excel template, fill it in and import it. You can export the full list any time.' },
      { question: 'Do members pay through Gymmigo?', answer: `Either way. Members can pay online in the app (you receive it minus ${PRICING.onlineFee}, paid out to your bank), or choose a plan and pay at your desk, which you record in Gymmigo at no fee.` },
      { question: 'Can I manage more than one branch?', answer: 'Yes. Each gym has its own members, plans, finance and staff, under one owner account.' },
      { question: 'How is it priced?', answer: `Gymmigo is free for gyms. You pay a one-time setup deposit of ${PRICING.setupDeposit}, which we refund when your contract ends, and ${PRICING.onlineFee} on payments members make online. Desk payments are free.` },
      { question: 'Can trainers work with my gym?', answer: 'Yes. Invite trainers to your gym, assign personal training to members and see their sessions.' },
    ],
  },
  trainers: {
    slug: 'trainers',
    leadRole: 'trainer',
    eyebrow: 'For trainers',
    title: 'Your clients, sessions and packages, without the spreadsheet.',
    lead: 'Publish packages, take bookings, get paid in cash or online and keep every session in one calendar. Free for trainers: create your profile in the app and our team verifies it.',
    primary: { label: 'Create your trainer profile', to: 'app' },
    secondary: { label: 'Talk to us', to: 'lead' },
    hero: ['trainer-home', 'trainer-packages'],
    heroAlt: ['Trainer home with clients, sessions and completion rate', 'Packages screen with a 12-session strength pack'],
    sections: [
      {
        title: 'Packages members can book.',
        body: 'Create session packs, monthly plans or single sessions with your price, duration and what is included.',
        points: ['Online, at the gym or home visits', 'Offer prices and add-ons like a diet plan', 'Members see your packages on your profile'],
        shot: 'trainer-packages',
        alt: 'Trainer packages: 12-session strength pack and single session',
      },
      {
        title: 'A day you can see at a glance.',
        body: 'New requests, today’s sessions and your completion rate on one screen. Go online when you are taking clients.',
        points: ['Accept or decline booking requests', 'Reschedule or cancel sessions when plans change', `Cash or online payments (${PRICING.onlineFee} on online), with payouts to your bank`],
        shot: 'trainer-dashboard',
        alt: 'Trainer home with today’s sessions, earnings this month and cash due',
      },
    ],
    steps: [
      { title: 'Build your profile', body: 'Certifications, specialities, photos and where you train. We verify it.' },
      { title: 'Publish packages', body: 'Sessions, plans and prices members can book.' },
      { title: 'Take bookings', body: 'Accept requests and schedule sessions.' },
      { title: 'Grow by reviews', body: 'Clients rate you after their sessions.' },
    ],
    faqs: [
      { question: 'Can I sign up as a trainer today?', answer: 'Yes. Create your trainer profile in the app; once our team verifies it, members can find and book you.' },
      { question: 'What does it cost?', answer: `Nothing to use. If a client pays you online through Gymmigo, ${PRICING.onlineFee} is deducted before the payout. Cash payments carry no fee.` },
      { question: 'Can I work with a gym?', answer: 'Yes. Gyms can invite you, and they can assign their members to you for personal training.' },
      { question: 'Can I train clients online?', answer: 'Yes. Each package says whether it is online, at a gym or a home visit.' },
    ],
  },
};

export const pricingRows: Array<{ item: string; value: string; detail: string }> = [
  { item: 'Gymmigo for gyms', value: PRICING.platform, detail: 'Every owner tool: members, check-ins, billing, reminders, POS, staff, trainers, branches and analytics. No monthly fee.' },
  { item: 'Setup deposit', value: PRICING.setupDeposit, detail: 'One time, depending on your gym size and branches. Refunded in full when your contract ends.' },
  { item: 'Online payments', value: `${PRICING.onlineFee} per payment`, detail: 'Only when a member pays online through Gymmigo. Includes payment-gateway charges; deducted before the payout to your bank.' },
  { item: 'Payments at your desk', value: PRICING.deskFee, detail: 'Cash, UPI or card you collect yourself and record in Gymmigo.' },
  { item: 'Members', value: 'Free', detail: 'The app, Migo, runs, community and the Fitness Card cost members nothing.' },
  { item: 'Trainers', value: 'Free', detail: `Profile, packages and bookings are free. Online bookings carry the same ${PRICING.onlineFee}.` },
];

export const pricingFaqs: Faq[] = [
  { question: 'Is Gymmigo really free for gyms?', answer: `Yes. There is no monthly or per-member fee. Gymmigo earns only from the ${PRICING.onlineFee} on online payments.` },
  { question: 'What is the setup deposit for, and when do I get it back?', answer: `It is a one-time deposit of ${PRICING.setupDeposit}, depending on your gym size and number of branches. It covers onboarding and is refunded in full when your contract ends.` },
  { question: 'Who pays the online payment fee?', answer: `It comes out of the amount the member pays: on a ₹1,500 membership paid online, you receive ₹1,440–₹1,455. Members don’t pay extra.` },
  { question: 'Do I have to accept online payments?', answer: 'No. Online payments are optional. You can keep collecting at the desk and record payments in Gymmigo at no cost.' },
  { question: 'Do members pay anything to Gymmigo?', answer: 'No. Members use the app free. They pay your gym for the membership, online or at your desk.' },
  { question: 'How long does setup take?', answer: 'Usually a day or two: your gym profile, plans and an Excel import of current members. We help over WhatsApp while you do it.' },
];
