import { execFileSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

// A fresh trainer per run. Same OTP approach as owner.spec: fake send-otp, seed the OTP in the e2e DB.
const DIGITS = `8${String(Date.now()).slice(-9)}`;
const PHONE = `+91${DIGITS}`;
const OTP = '246810';
const DB = {
  host: process.env.E2E_DB_HOST ?? '127.0.0.1',
  port: process.env.E2E_DB_PORT ?? '55432',
  user: process.env.E2E_DB_USER ?? 'postgres',
  name: process.env.E2E_DB_NAME ?? 'gymmigo_e2e',
  password: process.env.E2E_DB_PASSWORD ?? 'postgres',
};
const SHOTS = process.env.E2E_SHOTS;

function sql(q: string): boolean {
  try {
    execFileSync('psql', ['-h', DB.host, '-p', DB.port, '-U', DB.user, DB.name, '-qc', q], { env: { ...process.env, PGPASSWORD: DB.password }, stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

async function signUpAsTrainer(page: Page) {
  const hash = createHmac('sha256', process.env.JWT_SECRET_KEY ?? 'e2e-secret').update(OTP).digest('hex');
  test.skip(!sql(`INSERT INTO otp_sessions (id, phone, otp_hash, is_used, attempts, expires_at, created_at)
    VALUES ('${randomUUID()}', '${PHONE}', '${hash}', false, 0, now() + interval '5 minutes', now() + interval '1 second')`), 'needs the e2e database');
  await page.route('**/auth/send-otp', route => route.fulfill({ json: { success: true, data: { phone: PHONE, expires_in: 300, resend_after: 60 } } }));
  await page.goto('/login');
  await page.getByLabel('Mobile number').fill(DIGITS);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByLabel('Digit 1').click();
  await page.keyboard.type(OTP);

  await page.waitForURL(/\/onboarding\/role/);
  const trainerRole = page.getByRole('radio', { name: /Trainer/ });
  await expect(trainerRole).toBeEnabled(); // sign-up is open (was "Coming soon")
  await expect(page.getByText('Coming soon')).toHaveCount(0);
  await trainerRole.click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.waitForURL(/\/onboarding\/profile/);
  await page.getByLabel('Full name').fill('E2E Coach');
  await page.getByLabel('Experience (years)').fill('6');
  await page.getByRole('button', { name: /Done|Continue/ }).click();
}

test('a new trainer signs up, sets up while pending, and is live once verified', async ({ page }) => {
  test.setTimeout(120_000);
  await signUpAsTrainer(page);

  // Home: pending verification banner, empty state pointing to packages.
  await page.waitForURL(/\/app\/dashboard/);
  await expect(page.getByText('Gymmigo is verifying your profile')).toBeVisible();
  await expect(page.getByText('No bookings yet')).toBeVisible();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/trainer-home-pending.png`, fullPage: true });

  // Packages: create one with a 45-minute session length.
  await page.getByRole('link', { name: 'Packages' }).first().click();
  await page.waitForURL(/\/app\/trainer\/packages$/);
  await page.getByRole('button', { name: 'New package' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Name', { exact: true }).fill('Strength · 12 sessions');
  await sheet.getByRole('button', { name: '45 min' }).click();
  await sheet.getByLabel('Price (₹)', { exact: true }).fill('6000');
  await sheet.getByRole('button', { name: 'Create package' }).click();
  await expect(page.getByText('Strength · 12 sessions')).toBeVisible();
  await expect(page.getByText(/12 × 45 min/)).toBeVisible();

  // Schedule → weekly hours: open Monday mornings.
  await page.goto('/app/trainer/schedule');
  await page.getByRole('tab', { name: 'Weekly hours' }).click();
  await page.getByRole('switch', { name: 'Available on Monday' }).click();
  await page.getByRole('button', { name: 'Save weekly hours' }).click();
  await expect(page.getByText('Weekly hours saved')).toBeVisible();
  await page.reload();
  await page.getByRole('tab', { name: 'Weekly hours' }).click();
  await expect(page.getByRole('switch', { name: 'Available on Monday' })).toHaveAttribute('aria-checked', 'true');

  // Trainer profile: bio and pricing save; certificate sheet opens.
  await page.goto('/app/trainer/profile');
  await page.getByLabel('Bio').fill('Strength and mobility coach for busy professionals.');
  await page.getByLabel('Single session (₹)').fill('900');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Profile saved')).toBeVisible();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('dialog').getByLabel('Certificate')).toBeVisible();
  await page.keyboard.press('Escape');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/trainer-profile.png`, fullPage: true });

  // Old dashboard tab links land on the new pages.
  await page.goto('/app/dashboard?tab=bookings');
  await page.waitForURL(/\/app\/trainer\/clients$/);
  await expect(page.getByRole('heading', { name: 'Clients', exact: true })).toBeVisible();

  // Gymmigo verifies the trainer: the banner goes away.
  expect(sql(`UPDATE trainer_profiles SET verification_status = 'verified' WHERE user_id = (SELECT id FROM users WHERE phone = '${PHONE}')`)).toBe(true);
  await page.goto('/app/dashboard');
  await expect(page.getByRole('heading', { name: /Hi, E2E/ })).toBeVisible();
  await expect(page.getByText('Gymmigo is verifying your profile')).toHaveCount(0);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/trainer-home-verified.png`, fullPage: true });
});
