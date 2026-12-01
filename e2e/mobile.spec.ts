import { devices, expect, test, type Page } from '@playwright/test';

// iPhone users have no iOS app yet: the website is their app. Runs against the backend's local E2E stack.
const PHONE = '1234567890';
const OTP = '123456';
const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 13'];
const phone = { timezoneId: 'Asia/Kolkata', locale: 'en-IN', viewport, userAgent, deviceScaleFactor: deviceScaleFactor > 1 ? 1 : deviceScaleFactor, isMobile, hasTouch };
test.describe.configure({ mode: 'serial' });

// One sign-in for the whole file (OTP requests are rate limited).
let page: Page;
test.beforeAll(async ({ browser }) => {
  page = await (await browser.newContext(phone)).newPage();
  await signIn(page);
});
test.afterAll(() => page?.context().close());

async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Mobile number').fill(PHONE);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByLabel('Digit 1').click();
  await page.keyboard.type(OTP);
  await page.waitForURL(/\/app\/dashboard/);
}

const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test('iPhone: home sections, grind map → day, log a meal for coins, Today panel', async () => {
  await page.getByRole('button', { name: 'Close' }).first().click({ timeout: 5000 }).catch(() => undefined); // install banner
  for (const heading of ['Today’s log', 'Gym analytics', '28-day grind']) await expect(page.getByText(heading, { exact: true }).first()).toBeVisible();
  expect(await noSideScroll(page)).toBe(true);

  // Log a meal from the Today's log card; coins show in the toast and the top-bar chip.
  await page.getByRole('button', { name: /^Log a meal/ }).click();
  await page.getByLabel('What did you eat?').fill('Dal, 2 rotis, salad');
  await page.getByRole('button', { name: 'Save log' }).click();
  await expect(page.getByText(/^Logged/)).toBeVisible();

  // Today panel from the edge tab.
  await page.getByRole('button', { name: /^Open Today/ }).click();
  const panel = page.getByRole('dialog', { name: 'Today' });
  await expect(panel.getByText('Migo plan')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Ask Migo' })).toBeVisible();
  await expect(panel.getByRole('button', { name: /^Migo Coins · \d+/ })).toBeVisible(); // phones: coins live here, not in the top bar
  await panel.getByRole('button', { name: 'Close Today' }).first().click();

  // Tap a grind-map day → that day's page with today's meal.
  await page.getByRole('button', { name: /check-in|rest day/ }).last().click();
  await expect(page).toHaveURL(/\/app\/day\/\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByText('Dal, 2 rotis, salad').first()).toBeVisible();
  expect(await noSideScroll(page)).toBe(true);
});

test('iPhone: no page scrolls sideways', async () => {
  for (const path of ['/app/dashboard', '/app/my-analytics', '/app/coins', '/app/migo-today', '/app/migo', '/app/discovery', '/app/memberships', '/app/profile']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await page.waitForTimeout(400);
    const wide = await page.evaluate(() => {
      const w = window.innerWidth;
      return [...document.querySelectorAll('body *')]
        .filter(el => {
          const r = el.getBoundingClientRect();
          return r.right > w + 1 && r.width > 0 && getComputedStyle(el).position !== 'fixed' && !el.closest('[class*="overflow-x-auto"], [class*="overflow-hidden"], [class*="overflow-x-clip"]');
        })
        .slice(0, 3)
        .map(el => `${el.tagName}.${String((el as HTMLElement).className).slice(0, 80)}`);
    });
    expect({ path, wide }).toEqual({ path, wide: [] });
  }
});

test('iPhone: Migo starters and reply buttons', async () => {
  await page.goto('/app/migo');
  for (const s of ['Train today', 'Meals today', 'My week', 'Find a gym']) await expect(page.getByRole('button', { name: s })).toBeVisible();
  await page.getByLabel('Message Migo').fill('I had dal and rice for lunch, log it');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText(/Typing…|\d{1,2}:\d{2}/).last()).toBeVisible({ timeout: 45_000 });
  await expect(page.getByLabel('Message Migo')).toHaveCSS('font-size', '16px');
});
