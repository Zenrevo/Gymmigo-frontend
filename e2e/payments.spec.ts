import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

// Uses the data the backend payments e2e leaves behind ("Pay Iron" gym with payout details, an invoice with
// ₹1,200 due) and the local fake Cashfree (:8766) that scripts/e2e.sh starts. The Cashfree SDK redirect is
// replaced by a test hook; the fake marks the order paid, then the return page confirms it.
const DB = {
  host: process.env.E2E_DB_HOST ?? '127.0.0.1',
  port: process.env.E2E_DB_PORT ?? '55432',
  user: process.env.E2E_DB_USER ?? 'postgres',
  name: process.env.E2E_DB_NAME ?? 'gymmigo_e2e',
  password: process.env.E2E_DB_PASSWORD ?? 'postgres',
};
const CF = process.env.E2E_CF_URL ?? 'http://127.0.0.1:8766';

function sql(q: string): string | null {
  try {
    return execFileSync('psql', ['-h', DB.host, '-p', DB.port, '-U', DB.user, DB.name, '-tAc', q], { env: { ...process.env, PGPASSWORD: DB.password }, stdio: 'pipe' })
      .toString()
      .trim();
  } catch {
    return null;
  }
}

test.describe('online payments', () => {
  let token: string | null = null;

  test.beforeAll(async () => {
    token = sql(`SELECT i.share_token FROM gym_invoices i JOIN gyms g ON g.id = i.gym_id
                 WHERE g.name = 'Pay Iron' AND i.balance_due > 0 AND i.status <> 'canceled' ORDER BY i.created_at DESC LIMIT 1`);
    if (token) {
      // Start from an unpaid invoice so the test can run again on the same data.
      sql(`DELETE FROM invoice_payments WHERE invoice_id = (SELECT id FROM gym_invoices WHERE share_token = '${token}')`);
      sql(`UPDATE gym_invoices SET amount_paid = 0, balance_due = total_amount, status = 'pending', paid_at = NULL WHERE share_token = '${token}'`);
      sql("UPDATE platform_settings SET value = 'true' WHERE key = 'features.online_payments'");
      await new Promise(r => setTimeout(r, 16_000)); // the API caches settings for 15 s
    }
  });

  test.afterAll(() => {
    if (token) sql("UPDATE platform_settings SET value = 'false' WHERE key = 'features.online_payments'");
  });

  test('a member pays part of an invoice from the shared link, and the return page confirms it', async ({ page, request }) => {
    test.skip(!token, 'needs the backend payments e2e data (scripts/e2e.sh with E2E_KEEP=1)');
    test.setTimeout(90_000);
    await page.addInitScript(() => {
      (window as unknown as { __gmPayHook: (o: { order_id: string }) => void }).__gmPayHook = o => {
        (window as unknown as { __gmLastOrder: string }).__gmLastOrder = o.order_id;
      };
    });
    await page.goto(`/pay/${token}`);
    await expect(page.getByText(/Invoice /).first()).toBeVisible();
    await expect(page.getByText('Pay Iron')).toBeVisible();
    await expect(page.getByRole('button', { name: /Pay ₹1,200/ })).toBeVisible();
    await page.getByRole('button', { name: 'Part payment' }).click();
    await page.getByLabel('Amount (₹)').fill('5000');
    await page.getByRole('button', { name: /Pay ₹5,000/ }).click();
    await expect(page.getByRole('alert')).toContainText('up to ₹1,200');
    await page.getByLabel('Amount (₹)').fill('400');
    await page.getByRole('button', { name: /Pay ₹400/ }).click();
    const orderId = await page.waitForFunction(() => (window as unknown as { __gmLastOrder?: string }).__gmLastOrder).then(h => h.jsonValue());
    expect(orderId).toMatch(/^gm_/);

    // Not paid yet: the return page keeps confirming.
    await page.goto(`/payments/${orderId}`);
    await expect(page.getByText(/Confirming your payment/)).toBeVisible();
    // The customer completes the payment at Cashfree (the fake marks it paid); the page picks it up.
    const paid = await request.post(`${CF}/_test/pay/${orderId}`);
    expect(paid.ok()).toBeTruthy();
    await expect(page.getByText('Paid ₹400')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/Paid towards invoice/)).toBeVisible();
    expect(sql(`SELECT amount_paid FROM gym_invoices WHERE share_token = '${token}'`)).toBe('400');

    // The shared link now shows the remaining balance.
    await page.goto(`/pay/${token}`);
    await expect(page.getByRole('button', { name: /Pay ₹800/ })).toBeVisible();
  });

  test('an unknown payment shows a clear message', async ({ page }) => {
    await page.goto('/payments/gm_doesnotexist');
    await expect(page.getByText('Payment not found')).toBeVisible();
  });
});
