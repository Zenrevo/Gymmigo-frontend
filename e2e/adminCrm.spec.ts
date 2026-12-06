import { expect, test, type Page } from '@playwright/test';

// Admin › CRM against the e2e backend (gymmigo-backend: E2E_KEEP=1 scripts/e2e.sh → API on :8765).
// Signs in through the API (password + dev OTP), runs the lakehouse pipeline, then works a customer end to end:
// tag → segment → campaign, plus note, task, timeline, ledger, analytics and the catalog.
const API = process.env.E2E_API_URL ?? 'http://127.0.0.1:8765/api/v1';
const ADMIN = { username: process.env.E2E_ADMIN_USER ?? 'founder.one', password: process.env.E2E_ADMIN_PASSWORD ?? 'Another-Pass-99', otp: process.env.E2E_ADMIN_OTP ?? '246810' };

async function signIn(page: Page): Promise<boolean> {
  const r1 = await page.request.post(`${API}/admin/auth/login`, { data: { username: ADMIN.username, password: ADMIN.password } });
  if (!r1.ok()) return false;
  const step = (await r1.json()).data;
  if (step.stage !== 'otp') return false;
  const r2 = await page.request.post(`${API}/admin/auth/otp/verify`, { data: { challenge_token: step.challenge_token, otp: ADMIN.otp } });
  if (!r2.ok()) return false;
  const token = (await r2.json()).data.access_token as string;
  await page.addInitScript(t => sessionStorage.setItem('gymmigo_admin_token', t), token);
  return true;
}

test.describe.configure({ mode: 'serial' });

test.describe('admin CRM', () => {
  const tag = `e2evip${Date.now() % 1_000_000}`;

  test.beforeEach(async ({ page }) => {
    test.skip(!(await signIn(page)), 'needs the backend e2e stack with the founder.one admin');
  });

  test('lakehouse runs the pipeline and shows the catalog', async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto('/admin/crm/lakehouse');
    await expect(page.getByRole('heading', { name: 'CRM' })).toBeVisible();
    await page.getByRole('button', { name: 'Run now' }).click();
    await expect(page.getByText(/Pipeline finished|Done with/)).toBeVisible({ timeout: 90_000 });
    await expect(page.getByTestId('pipeline-source').first()).toBeVisible();
    await expect(page.getByText('Silver events', { exact: true })).toBeVisible();
    await expect(page.getByTestId('catalog-table').first()).toBeVisible();
    await page.getByRole('button', { name: /^Silver · / }).click();
    await page.getByTestId('catalog-table').filter({ hasText: 'crm_events' }).click();
    await expect(page.getByRole('dialog').getByRole('cell', { name: 'occurred_at' })).toBeVisible();
  });

  test('customer 360: tag, note, task and timeline', async ({ page }) => {
    await page.goto('/admin/crm');
    await expect(page.getByText('Matching', { exact: true })).toBeVisible();
    await page.getByLabel('Sort').selectOption('active_days:desc');
    const firstRow = page.locator('table tbody tr').first();
    await expect(firstRow).toBeVisible();
    await firstRow.click();
    await expect(page).toHaveURL(/\/admin\/crm\/c\//);
    await expect(page.getByText('Activity timeline', { exact: true })).toBeVisible();
    await expect(page.getByTestId('timeline-item').first()).toBeVisible();

    await page.getByLabel('New tag').fill(tag);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByText(`#${tag}`)).toBeVisible();

    await page.getByLabel('Add a note').fill('Called — wants a PT trial next week');
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(page.getByTestId('note').filter({ hasText: 'wants a PT trial' })).toBeVisible();

    await page.getByRole('button', { name: 'New task' }).click();
    await page.getByLabel('What needs doing').fill('Follow up on PT trial');
    await page.getByRole('button', { name: 'Create task' }).click();
    await expect(page.getByTestId('task-row').filter({ hasText: 'Follow up on PT trial' })).toBeVisible();

    await page.goto('/admin/crm/tasks');
    await page.getByLabel('Assignee').selectOption('all');
    await expect(page.getByText('Follow up on PT trial').first()).toBeVisible();
  });

  test('segment from the tag, then a campaign to it', async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto('/admin/crm/segments');
    await page.getByRole('button', { name: 'New segment' }).click();
    const dlg = page.getByRole('dialog');
    await dlg.getByLabel('Name').fill(`VIPs ${tag}`);
    await dlg.getByRole('button', { name: 'Add condition' }).click();
    await dlg.getByLabel('Field').selectOption({ label: 'Tags' });
    await dlg.getByRole('button', { name: tag }).click();
    await expect(dlg.getByTestId('preview-count')).toHaveText('1 people', { timeout: 15_000 });
    await dlg.getByRole('button', { name: 'Save segment' }).click();
    const card = page.getByTestId('segment-card').filter({ hasText: `VIPs ${tag}` });
    await expect(card).toBeVisible();

    await card.getByRole('button', { name: 'Campaign' }).click();
    await expect(page).toHaveURL(/\/admin\/crm\/campaigns/);
    const c = page.getByRole('dialog');
    await c.getByLabel('Campaign name (internal)').fill(`E2E ${tag}`);
    await c.getByLabel('Title').fill('Your PT trial is ready');
    await c.getByLabel('Message').fill('Book a free session with a coach this week.');
    await expect(c.getByTestId('preview-count')).toHaveText('1 people', { timeout: 15_000 });
    await c.getByRole('button', { name: 'Send…' }).click();
    await page.getByRole('button', { name: 'Send now' }).click();
    await expect(page.getByRole('dialog').getByText(/1 of 1 delivered/)).toBeVisible({ timeout: 30_000 });
  });

  test('transactions, activity stream and analytics render', async ({ page }) => {
    await page.goto('/admin/crm/transactions');
    await expect(page.getByText('Collected', { exact: true })).toBeVisible();
    await page.getByLabel('Window').selectOption('3650');
    await expect(page.locator('table tbody tr').first()).toBeVisible();
    await page.getByRole('button', { name: 'Needs attention' }).click();
    await expect(page.getByText('Matching rows', { exact: true })).toBeVisible();

    await page.goto('/admin/crm/events');
    await page.getByLabel('Window').selectOption('365');
    await expect(page.locator('table tbody tr').first()).toBeVisible();
    await page.locator('table tbody tr').first().click();
    await expect(page.getByRole('dialog').getByText('Properties', { exact: true })).toBeVisible();

    await page.goto('/admin/crm/analytics');
    await expect(page.getByText('Retention cohorts', { exact: true })).toBeVisible();
    await expect(page.getByTestId('cohort-table')).toBeVisible();
    await expect(page.getByTestId('funnel').getByText('1. Signed up')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Top customers', { exact: true })).toBeVisible();
  });

  test('usable on a phone: no sideways scroll, cards instead of a table', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ['/admin/crm', '/admin/crm/transactions', '/admin/crm/analytics', '/admin/crm/lakehouse']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: 'CRM' })).toBeVisible();
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(1);
    }
  });
});
