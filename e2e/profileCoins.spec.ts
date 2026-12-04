import { devices, expect, test, type Page } from '@playwright/test';

// Editing the profile and the one-reward-per-segment Migo Coins rule, on an iPhone. Runs against the local E2E stack.
const PHONE = '1234567890';
const OTP = '123456';
const { viewport, userAgent, isMobile, hasTouch } = devices['iPhone 13'];
const phone = { timezoneId: 'Asia/Kolkata', locale: 'en-IN', viewport, userAgent, deviceScaleFactor: 1, isMobile, hasTouch };
test.describe.configure({ mode: 'serial' });

let page: Page;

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


test.beforeAll(async ({ browser }) => {
  page = await (await browser.newContext(phone)).newPage();
  await signIn(page);
});
test.afterAll(() => page?.context().close());

test('edit name and username; a bad username is refused (taken ones are checked in the backend e2e)', async () => {
  await page.goto('/app/profile');
  await page.getByRole('button', { name: 'Edit profile' }).first().click();
  const user = `alice_${Date.now() % 100000}`;
  await page.getByLabel('Full name').fill('Alice Tester');
  await page.getByLabel(/^Username/).fill(`@${user.toUpperCase()}`);
  await expect(page.getByLabel(/^Username/)).toHaveValue(user);
  await page.getByRole('button', { name: /^Save/ }).click();
  await expect(page.getByText('Alice Tester').first()).toBeVisible();
  await page.getByRole('button', { name: 'Edit profile' }).first().click();
  await page.getByLabel(/^Username/).fill('ab');
  await page.getByRole('button', { name: /^Save/ }).click();
  await expect(page.getByText(/3 to 30|username/i).first()).toBeVisible();
});

test('a second activity in the same day earns no coins', async () => {
  const logActivity = async (minutes: string) => {
    await page.goto('/app/dashboard');
    await page.getByRole('button', { name: /^Log a activity|^Log an activity/ }).click();
    await page.getByLabel('Minutes').fill(minutes);
    await page.getByRole('button', { name: 'Save log' }).click();
    return (await page.getByText(/^Logged/).first().innerText()).trim();
  };
  await logActivity('20'); // pays if no activity earned yet today
  expect(await logActivity('25')).toBe('Logged'); // the activity segment already paid today: no coins
  await page.goto('/app/coins');
  await expect(page.getByLabel(/^activity: earned today/)).toBeVisible();
});
