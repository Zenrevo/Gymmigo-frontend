import { expect, test } from '@playwright/test';

// Admin login › Forgot password, with the admin API mocked (the backend flow is covered in gymmigo-backend e2e).
test('an admin resets a forgotten password with a phone code', async ({ page }) => {
  let resetBody: Record<string, unknown> | null = null;
  await page.route('**/admin/auth/password/forgot', r =>
    r.fulfill({ json: { success: true, data: { challenge_token: 'ch', expires_at: new Date(Date.now() + 6e5).toISOString(), phone_masked: '+91 •••••• 0001' } } }));
  await page.route('**/admin/auth/password/reset', r => {
    resetBody = r.request().postDataJSON();
    return r.fulfill({ status: 400, json: { success: false, error: { code: 'OTP_INVALID', message: 'That code is not right.' } } });
  });

  await page.goto('/admin/login');
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
  await page.getByLabel('Username').fill('founder.one');
  await page.getByRole('button', { name: 'Send code' }).click();

  await expect(page.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();
  await expect(page.getByText(/\+91 •••••• 0001/)).toBeVisible();
  await page.getByLabel('Digit 1').click();
  await page.keyboard.type('123456');
  await page.getByLabel('New password', { exact: true }).fill('Reset-Pass-7788');
  await page.getByLabel('Confirm password').fill('Reset-Pass-7788');
  await page.getByRole('button', { name: 'Reset and sign in' }).click();
  await expect(page.getByRole('alert')).toHaveText('That code is not right.');
  expect(resetBody).toEqual({ challenge_token: 'ch', otp: '123456', new_password: 'Reset-Pass-7788' });

  await page.getByRole('button', { name: 'Back to sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to Gymmigo Admin' })).toBeVisible();
});
