/**
 * The one place the public site gets prices and product claims from. Keep it true to the product:
 * every line here maps to something that exists in the app, web app or backend today.
 */

export const PRICING = {
  /** Gyms pay nothing to use the platform. */
  platform: 'Free',
  /** One-time deposit when a gym signs up; refunded when the contract ends. */
  setupDeposit: '₹5,000–₹10,000',
  /** Only on payments members make online through Gymmigo; includes payment-gateway charges. */
  onlineFee: '3–4%',
  /** Cash, UPI or card collected at the desk and recorded in Gymmigo. */
  deskFee: '0%',
} as const;

/** Worked example used on the pricing page: what the gym receives from one online payment. */
export function onlineExample(amount: number, low = 3, high = 4): { fee: [number, number]; net: [number, number] } {
  const fee: [number, number] = [Math.round((amount * low) / 100), Math.round((amount * high) / 100)];
  return { fee, net: [amount - fee[1], amount - fee[0]] };
}

export const inrWhole = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export type FeatureGroup = { title: string; items: string[] };

export const OWNER_FEATURES: FeatureGroup[] = [
  { title: 'Members and plans', items: ['Membership plans, renewals and cancellations', 'Accept applications from the app or enrol at the desk', 'Import members from Excel, export any time'] },
  { title: 'Desk and floor', items: ['QR check-in with live occupancy', 'Staff accounts with their own roles', 'Desk POS for supplements and merchandise, with stock alerts'] },
  { title: 'Billing', items: ['GST invoices with part payments and dues', 'Automatic WhatsApp and push reminders before renewals and for overdue bills', 'Online payments with payouts to your bank (optional)'] },
  { title: 'Growth', items: ['Your gym page in Explore with passes, photos, reviews and occupancy', 'Referral leads from members’ Fitness Cards', 'Revenue, expenses and attendance for each branch'] },
  { title: 'Trainers', items: ['Invite trainers to your gym', 'Assign personal training to members', 'Track PT sessions and packages'] },
];

export const MEMBER_FEATURES: FeatureGroup[] = [
  { title: 'Gyms', items: ['Find gyms near you with passes, facilities and live occupancy', 'Join a gym, pay online or at the desk', 'QR check-in and visit streaks'] },
  { title: 'Training', items: ['Log workouts, meals and activity', 'Steps, heart rate and sleep from Health Connect or Apple Health', 'GPS runs, live rooms with friends and the daily Run Club'] },
  { title: 'Migo AI coach', items: ['Ask about workouts, food and form', 'Training and diet plans you approve before they start', 'Remembers your goal and injuries'] },
  { title: 'Community', items: ['Posts, progress photos and 24-hour stories', 'Tag workout buddies and your gym, add music', 'Private accounts, close friends and Hidden Words'] },
  { title: 'Fitness Card', items: ['One shareable card with your stats, PRs and gym', 'QR identity at partner gyms', 'Invite friends with your link'] },
];

export const TRAINER_FEATURES: FeatureGroup[] = [
  { title: 'Profile', items: ['Certifications, specialities, gallery and reviews', 'Verified by the Gymmigo team'] },
  { title: 'Packages', items: ['Session packs, monthly plans or single sessions', 'Online, at the gym or home visits'] },
  { title: 'Bookings', items: ['Accept requests and schedule sessions', 'Paid in cash or online', 'Earnings and payouts in one place'] },
];
