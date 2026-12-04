import { devices, expect, request as pwRequest, test, type APIRequestContext, type Page } from '@playwright/test';

// Universal Fitness Card on an iPhone: add Instagram/Strava from the card page, pick a colour, hide a section, save the
// Story image, then open the public card signed out. The Fitness Profile and the Community profile both link to it.
// Runs against the backend's local E2E stack (gymmigo-backend: E2E_KEEP=1 scripts/e2e.sh).
const PHONE = '1234567890';
const OTP = '123456';
const API = process.env.E2E_API_URL ?? 'http://127.0.0.1:8765/api/v1';
const { viewport, userAgent, isMobile, hasTouch } = devices['iPhone 13'];
const phone = { timezoneId: 'Asia/Kolkata', locale: 'en-IN', viewport, userAgent, deviceScaleFactor: 1, isMobile, hasTouch };
test.describe.configure({ mode: 'serial' });

let page: Page;
let api: APIRequestContext;
let code = '';
const handle = `card.web${Date.now() % 100000}`;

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
  page = await (await browser.newContext({ ...phone, acceptDownloads: true })).newPage();
  await signIn(page);
  const token = await page.evaluate(() => localStorage.getItem('access_token'));
  api = await pwRequest.newContext({ baseURL: `${API}/`, extraHTTPHeaders: { Authorization: `Bearer ${token}` } });
  // Clean start on reruns: default colour, everything public, no accounts.
  const res = await api.patch('fitcard/fitness-card/me', {
    data: { theme: 'ember', show: { city: true, stats: true, social: true }, social_handles: { instagram: '', strava: '', youtube: '' } },
  });
  expect(res.ok()).toBe(true);
  code = (await res.json()).data.fitness_card.card_code;
});
test.afterAll(async () => {
  await api?.patch('fitcard/fitness-card/me', { data: { theme: 'ember', show: { city: true } } }).catch(() => undefined);
  await page?.context().close();
});

test('add accounts, pick a colour and hide a section', async () => {
  await page.goto('/app/profile/card');
  const card = page.getByTestId('universal-card');
  await expect(card).toBeVisible();
  await expect(card.getByText(code)).toBeVisible();

  await page.getByLabel('Instagram', { exact: true }).fill(`https://www.instagram.com/${handle}/`);
  await page.getByLabel('Strava', { exact: true }).fill('98765');
  await page.getByRole('button', { name: 'Save accounts' }).click();
  await expect(page.getByText('Accounts saved')).toBeVisible();
  // The server keeps the bare username from the pasted link.
  await expect(card.getByRole('link', { name: `Instagram: @${handle}` })).toBeVisible();
  await expect(page.getByLabel('Instagram', { exact: true })).toHaveValue(handle);

  await page.getByRole('radio', { name: 'Ocean' }).click();
  await expect(card).toHaveAttribute('data-theme', 'ocean');

  const city = page.getByRole('switch', { name: 'Show City' });
  await expect(city).toHaveAttribute('aria-checked', 'true');
  await city.click();
  await expect(city).toHaveAttribute('aria-checked', 'false');
  expect(await noSideScroll(page)).toBe(true);
});

test('save the Story image', async () => {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save image' }).click()]);
  expect(download.suggestedFilename()).toBe(`gymmigo-fitness-card-${code}.png`);
  const path = await download.path();
  const { statSync } = await import('node:fs');
  expect(statSync(path!).size).toBeGreaterThan(20_000);
});

test('the public card, signed out', async ({ browser }) => {
  const ctx = await browser.newContext(phone);
  const p = await ctx.newPage();
  await p.goto(`/fitness-card/${code.toLowerCase()}`);
  const card = p.getByTestId('universal-card');
  await expect(card).toHaveAttribute('data-theme', 'ocean');
  await expect(card.getByText(code)).toBeVisible();
  await expect(card.getByRole('link', { name: `Instagram: @${handle}` })).toHaveAttribute('href', `https://www.instagram.com/${handle}`);
  await expect(card.getByRole('link', { name: 'Strava: 98765' })).toBeVisible();
  await expect(p.getByRole('link', { name: 'Edit card' })).toHaveCount(0);
  await expect(p.getByRole('link', { name: 'Join Gymmigo' })).toBeVisible();
  expect(await noSideScroll(p)).toBe(true);
  await ctx.close();
});

test('fitness profile and Community profile are one identity', async () => {
  await page.goto('/app/profile');
  await expect(page.getByTestId('follow-counts')).toContainText('posts');
  await expect(page.getByRole('link', { name: `Instagram: @${handle}` }).first()).toBeVisible();
  await page.getByText('Universal Fitness Card').first().click();
  await expect(page).toHaveURL(/\/app\/profile\/card$/);

  await page.goto('/app/community/u/me');
  await expect(page.getByRole('link', { name: `Instagram: @${handle}` })).toBeVisible();
  await page.getByRole('link', { name: /My Fitness Card/ }).click();
  await expect(page).toHaveURL(/\/app\/profile\/card$/);
  // The owner sees "Edit card" on their own public page.
  await page.goto(`/fitness-card/${code}`);
  await expect(page.getByRole('link', { name: 'Edit card' })).toBeVisible();
});
