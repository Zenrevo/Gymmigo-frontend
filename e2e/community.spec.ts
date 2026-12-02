import { devices, expect, test, type Page } from '@playwright/test';

// Community mode on an iPhone (the website is the iPhone app). Runs against the backend's local E2E stack,
// after its suite has created community users and posts.
const PHONE = '1234567890';
const OTP = '123456';
const { viewport, userAgent, isMobile, hasTouch } = devices['iPhone 13'];
const phone = { timezoneId: 'Asia/Kolkata', locale: 'en-IN', viewport, userAgent, deviceScaleFactor: 1, isMobile, hasTouch };
test.describe.configure({ mode: 'serial' });

let page: Page;
const tag = `e2etag${Date.now() % 1_000_000}`;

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

const tabs = (p: Page) => p.getByRole('navigation', { name: 'Tabs' }).getByRole('link').allInnerTexts();
const noSideScroll = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test.beforeAll(async ({ browser }) => {
  page = await (await browser.newContext(phone)).newPage();
  await signIn(page);
});
test.afterAll(() => page?.context().close());

test('switch to Community: its own bottom bar', async () => {
  await page.goto('/app/dashboard');
  await page.getByRole('tab', { name: 'Community' }).first().click();
  await expect(page).toHaveURL(/\/app\/community$/);
  await page.getByRole('button', { name: 'Let’s go' }).click({ timeout: 5000 }).catch(() => undefined);
  expect((await tabs(page)).map(t => t.trim())).toEqual(['Feed', 'Discover', 'Create', 'Events', 'Me']);
  expect(await noSideScroll(page)).toBe(true);
});

test('post with a #tag, find it in Discover', async () => {
  await page.goto('/app/community/new');
  await page.getByLabel('Caption').fill(`Leg day done #${tag}`);
  await page.getByRole('button', { name: 'Share' }).click();
  await expect(page).toHaveURL(/\/app\/community\/p\//);
  await expect(page.getByText('Leg day done').first()).toBeVisible();
  await page.goto(`/app/community/discover?q=%23${tag}`);
  await expect(page.getByText('Leg day done').first()).toBeVisible();
  expect(await noSideScroll(page)).toBe(true);
});

test('host a group run and start a challenge', async () => {
  await page.goto('/app/community/events/new?kind=group_run');
  await page.getByLabel('Title', { exact: true }).fill('E2E sunrise 5k');
  // 40 minutes from now, in India time (the page's time zone).
  const ist = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(Date.now() + 40 * 60_000))
    .reduce<Record<string, string>>((a, x) => ({ ...a, [x.type]: x.value }), {});
  await page.getByLabel('Date', { exact: true }).fill(`${ist.year}-${ist.month}-${ist.day}`);
  await page.getByLabel('Starts', { exact: true }).fill(`${ist.hour}:${ist.minute}`);
  await page.getByLabel(/^Spots/).fill('10');
  await page.getByRole('button', { name: 'Post event' }).click();
  await expect(page).toHaveURL(/\/app\/community\/e\//);
  await expect(page.getByText('E2E sunrise 5k')).toBeVisible();
  await expect(page.getByText('1 going of 10')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start group run' })).toBeEnabled();
  expect(await noSideScroll(page)).toBe(true);

  await page.goto('/app/community/challenges/new');
  await page.getByLabel('Title', { exact: true }).fill('E2E 10k steps');
  await page.getByRole('button', { name: 'Start challenge' }).click();
  await expect(page).toHaveURL(/\/app\/community\/c\//);
  await expect(page.getByText('Leaderboard')).toBeVisible();
  await expect(page.getByText(/of 50k steps/)).toBeVisible();
  await page.goto('/app/community/events');
  await expect(page.getByText('E2E sunrise 5k').first()).toBeVisible();
  expect(await noSideScroll(page)).toBe(true);
});

test('report and block from the menu, then unblock', async () => {
  // Start clean (a previous run may have stopped after blocking).
  await page.goto('/app/community/blocked');
  await page.waitForLoadState('networkidle');
  for (let i = 0; i < 5 && (await page.getByRole('button', { name: 'Unblock' }).count()); i++) {
    await page.getByRole('button', { name: 'Unblock' }).first().click();
    await page.waitForTimeout(500);
  }
  await page.goto('/app/community');
  const theirs = page.getByRole('article').filter({ hasText: 'Community A' }).first();
  await theirs.getByRole('button', { name: 'More' }).click();
  await page.getByRole('button', { name: /^Report/ }).click();
  await page.getByRole('button', { name: 'Spam or scam' }).click();
  await expect(page.getByText('Thanks for telling us')).toBeVisible();
  await page.getByRole('article').filter({ hasText: 'Community A' }).first().getByRole('button', { name: 'More' }).click();
  await page.getByRole('button', { name: /^Block Community A/ }).click();
  await page.getByRole('button', { name: 'Block', exact: true }).click();
  await expect(page.getByRole('article').filter({ hasText: 'Community A' })).toHaveCount(0); // gone from the feed
  await page.goto('/app/community/blocked');
  await page.getByRole('button', { name: 'Unblock' }).first().click();
  await expect(page.getByText('Unblocked')).toBeVisible();
});

test('back to Fitness: the original tabs return; Community pages never scroll sideways', async () => {
  for (const path of ['/app/community', '/app/community/discover', '/app/community/events', '/app/community/challenges', '/app/community/u/me', '/app/community/new']) {
    await page.goto(path);
    await page.waitForTimeout(600);
    expect({ path, ok: await noSideScroll(page) }).toEqual({ path, ok: true });
  }
  await page.goto('/app/community');
  await page.getByRole('tab', { name: 'Fitness' }).click();
  await expect(page).toHaveURL(/\/app\/dashboard/);
  const bar = page.getByRole('navigation', { name: 'Tabs' });
  await expect(bar).toContainText('Home');
  await expect(bar).not.toContainText('Feed');
});
