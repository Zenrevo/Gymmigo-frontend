import { execFileSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import { devices, expect, request as pwRequest, test, type APIRequestContext, type Page } from '@playwright/test';

// Community v2 on an iPhone: edit a post ("Edited"), save to a collection, a buddy's story with a poll, a private account's
// follow request, and a buddy's photo tag on the Tagged tab. Runs against the backend's local E2E stack
// (gymmigo-backend: E2E_KEEP=1 scripts/e2e.sh). The "buddy" is a second member driven through the API: their sign-in
// code is stored the way the backend's own e2e does it (no SMS here).
const PHONE = '1234567890';
const OTP = '123456';
const API = process.env.E2E_API_URL ?? 'http://127.0.0.1:8765/api/v1';
const JWT = process.env.E2E_JWT_SECRET ?? 'e2e-secret';
const DB = {
  host: process.env.E2E_DB_HOST ?? '127.0.0.1',
  port: process.env.E2E_DB_PORT ?? '55432',
  user: process.env.E2E_DB_USER ?? 'postgres',
  name: process.env.E2E_DB_NAME ?? 'gymmigo_e2e',
  password: process.env.E2E_DB_PASSWORD ?? 'postgres',
};
const BUDDY_PHONE = '+919844400091';
const IMG = (n: string) => `https://cdn.e2e.test/gymmigo/web-v2-${n}.jpg`;
const { viewport, userAgent, isMobile, hasTouch } = devices['iPhone 13'];
const phone = { timezoneId: 'Asia/Kolkata', locale: 'en-IN', viewport, userAgent, deviceScaleFactor: 1, isMobile, hasTouch };
test.describe.configure({ mode: 'serial' });

function sql(q: string, ...args: string[]): string | null {
  try {
    const vars = args.flatMap((a, i) => ['-v', `a${i + 1}=${a}`]);
    // On stdin (not -c) so psql fills in :'a1'… as safely quoted literals.
    return execFileSync('psql', ['-h', DB.host, '-p', DB.port, '-U', DB.user, DB.name, '-v', 'ON_ERROR_STOP=1', ...vars, '-tA'], {
      env: { ...process.env, PGPASSWORD: DB.password },
      input: q,
      stdio: 'pipe',
    })
      .toString()
      .trim();
  } catch {
    return null;
  }
}

type Who = { api: APIRequestContext; id: string };
async function ok<T = Record<string, unknown>>(res: Promise<import('@playwright/test').APIResponse>): Promise<T> {
  const r = await res;
  const body = await r.json();
  if (!r.ok()) throw new Error(`${r.url()} → ${r.status()} ${JSON.stringify(body)}`);
  return body.data as T;
}

async function asUser(token: string): Promise<Who> {
  const api = await pwRequest.newContext({ baseURL: `${API}/`, extraHTTPHeaders: { Authorization: `Bearer ${token}` } });
  const me = await ok<{ id?: string; user?: { id: string } }>(api.get('auth/me'));
  return { api, id: me.id ?? me.user!.id };
}

/** A second member through the API (OTP stored like the backend e2e's seed_otp). */
async function buddy(): Promise<Who> {
  const digest = createHmac('sha256', JWT).update(OTP).digest('hex');
  sql(
    "INSERT INTO otp_sessions (id, phone, otp_hash, is_used, attempts, expires_at, created_at) VALUES (:'a1', :'a2', :'a3', false, 0, now() + interval '5 minutes', now())",
    randomUUID(),
    BUDDY_PHONE,
    digest,
  );
  const anon = await pwRequest.newContext({ baseURL: `${API}/` });
  const v = await ok<{ tokens?: { access_token: string }; access_token?: string }>(anon.post('auth/verify-otp', { data: { phone: BUDDY_PHONE, otp: OTP } }));
  let token = v.tokens?.access_token ?? v.access_token!;
  let who = await asUser(token);
  const me = await ok<{ roles?: (string | { role: string })[] }>(who.api.get('auth/me'));
  if (!(me.roles ?? []).some(r => (typeof r === 'string' ? r : r.role) === 'user')) {
    token = (await ok<{ tokens: { access_token: string } }>(who.api.post('auth/register-role', { data: { role: 'user' } }))).tokens.access_token;
    who = await asUser(token);
  }
  await ok(who.api.patch('profile/me', { data: { full_name: 'Story Buddy', city: 'Mumbai' } }));
  sql("UPDATE personal_profiles SET username = 'story_buddy_web' WHERE user_id = :'a1'", who.id);
  return who;
}

let page: Page;
let me: Who;
let pal: Who | null = null;
const stamp = Date.now() % 1_000_000;

async function signIn(p: Page) {
  await p.goto('/login');
  await p.getByLabel('Mobile number').fill(PHONE);
  await p.getByRole('checkbox').check();
  for (let k = 0; k < 8; k++) {
    await p.getByRole('button', { name: 'Send code' }).click();
    if (await p.getByLabel('Digit 1').waitFor({ timeout: 4000 }).then(() => true, () => false)) break;
    await p.waitForTimeout(15000);
  }
  await p.getByLabel('Digit 1').click();
  await p.keyboard.type(OTP);
  await p.waitForURL(/\/app\//);
}
const noSideScroll = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test.beforeAll(async ({ browser }) => {
  page = await (await browser.newContext(phone)).newPage();
  await signIn(page);
  me = await asUser((await page.evaluate(() => localStorage.getItem('access_token')))!);
  // Start public, with nothing pending from an earlier run.
  await ok(me.api.patch('community/settings', { data: { is_private: false, approve_tags: false, tags_from: 'everyone' } }));
  pal = await buddy().catch(e => (console.log('buddy setup failed:', e), null));
});
test.afterAll(async () => {
  await me?.api.patch('community/settings', { data: { is_private: false } }).catch(() => undefined);
  await page?.context().close();
});

test('edit a post: new caption and the “Edited” label', async () => {
  await page.goto('/app/community/new');
  await page.getByLabel('Caption').fill(`Squat day #webv2${stamp}`);
  await page.getByRole('button', { name: 'Share' }).click();
  await expect(page).toHaveURL(/\/app\/community\/p\//);
  await page.getByRole('article').first().getByRole('button', { name: 'More' }).click();
  await page.getByRole('button', { name: /^Edit/ }).click();
  await expect(page).toHaveURL(/\/app\/community\/new\?edit=/);
  await expect(page.getByLabel('Caption')).toHaveValue(`Squat day #webv2${stamp}`);
  await page.getByLabel('Caption').fill(`Squat day, 5×5 at 100 kg #webv2${stamp}`);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page).toHaveURL(/\/app\/community\/p\//);
  await expect(page.getByText('5×5 at 100 kg').first()).toBeVisible();
  await expect(page.getByText('Edited').first()).toBeVisible();
  expect(await noSideScroll(page)).toBe(true);
});

test('save a buddy’s post into a new collection', async () => {
  test.skip(!pal, 'needs a second member (psql to the e2e database)');
  await ok(me.api.post(`social/follow/${pal!.id}`));
  const post = await ok<{ id: string }>(pal!.api.post('community/posts', { data: { text: `Leg day ideas: pause squats ${stamp}` } }));
  await page.goto(`/app/community/p/${post.id}`);
  await page.getByRole('article').first().getByRole('button', { name: 'More' }).click();
  await page.getByRole('button', { name: /^Save to collection/ }).click();
  await page.getByLabel('New collection').fill(`Leg day ${stamp}`);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText(`In Leg day ${stamp}.`)).toBeVisible();
  await page.goto('/app/community/saved');
  await page.getByText(`Leg day ${stamp}`).first().click();
  await expect(page.getByText(`pause squats ${stamp}`).first()).toBeVisible();
  expect(await noSideScroll(page)).toBe(true);
});

test('a buddy’s story from the tray: vote in the poll, react', async () => {
  test.skip(!pal, 'needs a second member');
  await ok(pal!.api.post('community/stories', {
    data: {
      media: { url: IMG(`story-${stamp}`), type: 'image', w: 1080, h: 1920 },
      stickers: [
        { type: 'text', text: 'PR attempt', style: 'bold', x: 0.5, y: 0.2 },
        { type: 'poll', question: 'Legs or chest?', options: ['Legs', 'Chest'], x: 0.5, y: 0.6 },
      ],
    },
  }));
  await page.goto('/app/community');
  await page.getByRole('button', { name: 'Let’s go' }).click({ timeout: 5000 }).catch(() => undefined); // first-visit welcome
  await page.getByRole('button', { name: /^Story Buddy’s story/ }).first().click();
  await expect(page).toHaveURL(/\/app\/community\/stories\?/);
  await expect(page.getByText('PR attempt')).toBeVisible();
  await page.getByRole('button', { name: 'Vote Legs' }).click();
  await expect(page.getByRole('button', { name: 'Legs: 100%' })).toBeVisible();
  await page.getByRole('button', { name: 'React 💪' }).click();
  await expect(page.getByText('Sent 💪')).toBeVisible();
  await page.getByRole('button', { name: 'Close stories' }).click();
  await expect(page).not.toHaveURL(/stories/);
});

test('private account: a follow request to confirm', async () => {
  test.skip(!pal, 'needs a second member');
  await pal!.api.delete(`social/follow/${me.id}`).catch(() => undefined);
  await page.goto('/app/community/privacy');
  const priv = page.getByRole('switch', { name: 'Private account' });
  if (!(await priv.isChecked())) await priv.click();
  await expect(priv).toBeChecked();
  const card = await ok<{ follow_status: string }>(pal!.api.post(`social/follow/${me.id}`));
  expect(card.follow_status).toBe('requested');
  await page.goto('/app/community/requests');
  await expect(page.getByText('Story Buddy')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('Story Buddy')).toHaveCount(0);
  const theirView = await ok<{ locked: boolean }>(pal!.api.get(`community/users/${me.id}`));
  expect(theirView.locked).toBe(false);
  await page.goto('/app/community/privacy');
  await page.getByRole('switch', { name: 'Private account' }).click();
  await expect(page.getByRole('switch', { name: 'Private account' })).not.toBeChecked();
});

test('tagged by a buddy: the post shows on my Tagged tab', async () => {
  test.skip(!pal, 'needs a second member');
  await ok(pal!.api.post('community/posts', {
    data: { text: `Spotting my training partner ${stamp}`, media: [{ url: IMG(`tag-${stamp}`), type: 'image', w: 1080, h: 1350 }], people_tags: [{ user_id: me.id, media_index: 0, x: 0.4, y: 0.5 }] },
  }));
  await page.goto('/app/community/u/me');
  await page.getByRole('tab', { name: 'Tagged' }).click();
  await expect(page.getByText(`Spotting my training partner ${stamp}`).first()).toBeVisible();
  for (const path of ['/app/community/privacy', '/app/community/saved', '/app/community/archive', '/app/community/stories/new', '/app/community/hidden-words']) {
    await page.goto(path);
    await page.waitForTimeout(500);
    expect({ path, ok: await noSideScroll(page) }).toEqual({ path, ok: true });
  }
});
