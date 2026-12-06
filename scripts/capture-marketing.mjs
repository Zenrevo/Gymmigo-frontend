// Captures real web-app screens for the marketing site from the LOCAL e2e stack with demo data
// (scripts/demo/seed_demo.py). Usage: (Vite on :5174 pointing at :8765) node scripts/capture-marketing.mjs
// Writes public/marketing/{light,dark}/<name>-{300,450,600}.webp + -300.jpg, and raw PNGs to $RAW for the video.
import { execFileSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const WEB = process.env.WEB ?? 'http://127.0.0.1:5174';
const RAW = process.env.RAW ?? 'video/public/raw';
const OTP = '135790';
const THEME_KEY = 'gymmigo_theme';
const PG = ['-h', '127.0.0.1', '-p', '55432', '-U', 'postgres', 'gymmigo_e2e'];
const psql = sql => execFileSync('psql', [...PG, '-tAqc', sql], { encoding: 'utf8' }).trim();
const GYM = psql("SELECT id FROM gyms WHERE name='Iron Haus Fitness' AND is_active LIMIT 1");
if (!GYM) throw new Error('run scripts/demo/seed_demo.py first');
const G = `/app/gym-owner/gyms/${GYM}`;

const SHOTS = {
  owner: ['+919811100001', [
    ['owner-dashboard', '/app/dashboard'],
    ['owner-members', `${G}/members`],
    ['owner-invoices', `${G}/billing`],
    ['owner-pos', `${G}/pos`],
    ['owner-analytics', `${G}/analytics`],
    ['owner-reminders', `${G}/reminders`],
    ['owner-plans', `${G}/plans`],
  ]],
  trainer: ['+919811100002', [
    ['trainer-dashboard', '/app/trainer'],
    ['trainer-packages-web', '/app/trainer/packages'],
    ['trainer-profile', '/app/trainer/profile'],
  ]],
  member: ['+919811100010', [
    ['member-home', '/app/dashboard'],
    ['member-gym', `/app/gyms/${GYM}`],
    ['member-memberships', '/app/memberships'],
    ['member-migo', '/app/migo'],
    ['member-community', '/app/community'],
    ['member-card', '/app/profile/card'],
    ['member-notifications', '/app/notifications'],
  ]],
};

function seedOtp(phone) {
  const hash = createHmac('sha256', process.env.JWT_SECRET_KEY ?? 'e2e-secret').update(OTP).digest('hex');
  psql(`INSERT INTO otp_sessions (id, phone, otp_hash, is_used, attempts, expires_at, created_at)
    VALUES ('${randomUUID()}', '${phone}', '${hash}', false, 0, now() + interval '5 minutes', now() + interval '1 second')`);
}

const ROLE_LABEL = { owner: /Gym Owner/, trainer: /Trainer/, member: /Member|Fitness/ };
async function signIn(page, phone, role) {
  seedOtp(phone);
  await page.route('**/auth/send-otp', r => r.fulfill({ json: { success: true, data: { phone, expires_in: 300, resend_after: 60 } } }));
  await page.goto(`${WEB}/login`);
  await page.getByLabel('Mobile number').fill(phone.slice(3));
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByLabel('Digit 1').click();
  await page.keyboard.type(OTP);
  await page.waitForURL(/\/app\/|\/onboarding\/role/, { timeout: 30_000 });
  if (page.url().includes('/onboarding/role')) {
    await page.getByRole('radio', { name: ROLE_LABEL[role] }).first().click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.waitForURL(/\/app\/|\/onboarding\/profile/, { timeout: 30_000 });
  }
}

function variants(png, name, scheme) {
  const dir = `public/marketing/${scheme}`;
  mkdirSync(dir, { recursive: true });
  for (const w of [300, 450, 600]) execFileSync('convert', [png, '-resize', `${w}x`, '-quality', '82', `${dir}/${name}-${w}.webp`]);
  execFileSync('convert', [png, '-resize', '300x', '-quality', '80', `${dir}/${name}-300.jpg`]);
}

mkdirSync(RAW, { recursive: true });
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
for (const scheme of ['light', 'dark']) {
  for (const [role, [phone, pages]] of Object.entries(SHOTS)) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, timezoneId: 'Asia/Kolkata' });
    await ctx.addInitScript(([k, v]) => { try { localStorage.setItem(k, v); } catch {} }, [THEME_KEY, scheme]);
    const page = await ctx.newPage();
    await signIn(page, phone, role);
    for (const [name, path] of pages) {
      await page.goto(`${WEB}${path}`);
      await page.waitForLoadState('networkidle').catch(() => {});
      await page.waitForTimeout(1200);
      const welcome = page.getByRole('button', { name: /Let.s go/ });
      if (await welcome.isVisible().catch(() => false)) { await welcome.click(); await page.waitForTimeout(600); }
      const png = `${RAW}/${scheme}-${name}.png`;
      await page.screenshot({ path: png });
      variants(png, name, scheme);
      console.log(scheme, role, name);
    }
    if (scheme === 'light') {
      // Desktop frames for the video and laptop mockups.
      await page.setViewportSize({ width: 1440, height: 900 });
      for (const [name, path] of pages) {
        await page.goto(`${WEB}${path}`);
        await page.waitForLoadState('networkidle').catch(() => {});
        await page.waitForTimeout(1200);
        await page.screenshot({ path: `${RAW}/desktop-${name}.png` });
      }
    }
    await ctx.close();
  }
}
await browser.close();
