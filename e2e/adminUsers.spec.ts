import { expect, test, type Page } from '@playwright/test';

// Admin › Users against the e2e backend (gymmigo-backend: E2E_KEEP=1 scripts/e2e.sh → API on :8765).
// Status, trainer + gym owner verification and filters, all from the user sheet. Uses +919876500001, which the
// backend suite leaves as a member with trainer and gym owner profiles; the test puts everything back.
const API = process.env.E2E_API_URL ?? 'http://127.0.0.1:8765/api/v1';
const ADMIN = { username: process.env.E2E_ADMIN_USER ?? 'founder.one', password: process.env.E2E_ADMIN_PASSWORD ?? 'Another-Pass-99', otp: process.env.E2E_ADMIN_OTP ?? '246810' };
const PHONE = '9876500001';

async function signIn(page: Page): Promise<boolean> {
  const r1 = await page.request.post(`${API}/admin/auth/login`, { data: { username: ADMIN.username, password: ADMIN.password } });
  if (!r1.ok()) return false;
  const step = (await r1.json()).data;
  if (step.stage !== 'otp') return false;
  const r2 = await page.request.post(`${API}/admin/auth/otp/verify`, { data: { challenge_token: step.challenge_token, otp: ADMIN.otp } });
  if (!r2.ok()) return false;
  await page.addInitScript(t => sessionStorage.setItem('gymmigo_admin_token', t), (await r2.json()).data.access_token as string);
  return true;
}

async function openUser(page: Page) {
  await page.goto('/admin/users');
  await page.getByPlaceholder('Name, phone or email').fill(PHONE);
  await page.waitForLoadState('networkidle');
  await page.getByText(`+91${PHONE}`).first().click();
  await expect(page).toHaveURL(/[?&]open=/);
  await page.waitForLoadState('networkidle');
  return page.getByRole('dialog');
}

test('status, verification and filters from the user sheet', async ({ page }) => {
  test.setTimeout(120_000);
  test.skip(!(await signIn(page)), 'needs the backend e2e stack with the founder.one admin');
  const sheet = await openUser(page);
  await expect(sheet.getByText('Account status', { exact: true })).toBeVisible();

  // Start from Active (a previous run may have stopped half-way).
  const status = sheet.getByLabel('Account status');
  if ((await status.inputValue()) !== 'active') {
    await status.selectOption('active');
    await sheet.getByRole('button', { name: 'Apply' }).click();
    await expect(sheet.getByRole('button', { name: 'Apply' })).toHaveCount(0);
    await page.waitForLoadState('networkidle');
  }

  // Ban needs a reason; then the list status filter finds the user under Banned.
  await sheet.getByLabel('Account status').selectOption('banned');
  const apply = sheet.getByRole('button', { name: 'Apply' });
  await expect(apply).toBeDisabled();
  await sheet.getByLabel('Reason (saved in the audit log)').fill('Spam reports');
  await apply.click();
  await expect(page.getByText('User banned')).toBeVisible();
  await expect(sheet.getByLabel('Account status')).toHaveValue('banned');
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(sheet).toBeHidden();
  await expect(page).not.toHaveURL(/open=/);
  await page.getByLabel('Status', { exact: true }).selectOption('banned');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('table').getByText(`+91${PHONE}`)).toBeVisible();
  await page.getByLabel('Status', { exact: true }).selectOption('active');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('table').getByText(`+91${PHONE}`)).toHaveCount(0);

  // Deactivated, then back to Active.
  await page.getByLabel('Status', { exact: true }).selectOption('');
  const again = await openUser(page);
  await again.getByLabel('Account status').selectOption('deactivated');
  await again.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText('Account deactivated')).toBeVisible();
  await expect(again.getByRole('button', { name: 'Apply' })).toHaveCount(0);
  await again.getByLabel('Account status').selectOption('active');
  await again.getByRole('button', { name: 'Apply' }).click();
  await expect(again.getByLabel('Account status')).toHaveValue('active');

  // Trainer: reject (reason required), then verify again.
  const saveDone = async () => {
    await expect(page.getByText('Verification saved').last()).toBeVisible();
    await expect(again.getByRole('button', { name: 'Save' })).toHaveCount(0);
  };
  if ((await again.getByLabel('Trainer verification').inputValue()) === 'rejected') {
    await again.getByLabel('Trainer verification').selectOption('verified');
    await again.getByRole('button', { name: 'Save' }).first().click();
    await saveDone();
  }
  await again.getByLabel('Trainer verification').selectOption('rejected');
  const save = again.getByRole('button', { name: 'Save' }).first();
  await expect(save).toBeDisabled();
  await again.getByLabel('Reason (shown to them)').fill('Add a certificate photo');
  await save.click();
  await saveDone();
  await expect(again.getByLabel('Trainer verification')).toHaveValue('rejected');
  await again.getByLabel('Trainer verification').selectOption('verified');
  await again.getByRole('button', { name: 'Save' }).first().click();
  await saveDone();
  await expect(again.getByLabel('Trainer verification')).toHaveValue('verified');

  // Gym owner: moves between states from the sheet, ending verified.
  const owner = again.getByLabel('Gym owner verification');
  await owner.selectOption((await owner.inputValue()) === 'under_review' ? 'pending' : 'under_review');
  await again.getByRole('button', { name: 'Save' }).first().click();
  await saveDone();
  await owner.selectOption('verified');
  await again.getByRole('button', { name: 'Save' }).first().click();
  await saveDone();
  await expect(again.getByLabel('Gym owner verification')).toHaveValue('verified');

  // Sort switches without errors.
  await again.getByRole('button', { name: 'Close' }).click();
  await page.getByLabel('Sort').selectOption('last_seen');
  await expect(page.getByRole('table').or(page.locator('[role=list]')).first()).toBeVisible();
});

test('Esc on a dropdown closes the dropdown, not the sheet', async ({ page }) => {
  test.skip(!(await signIn(page)), 'needs the backend e2e stack with the founder.one admin');
  const sheet = await openUser(page);
  await sheet.getByLabel('Account status').focus();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeVisible();
});
