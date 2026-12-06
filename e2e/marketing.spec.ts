import { expect, test } from '@playwright/test';

// Public site: pricing is stated correctly everywhere, retired features are gone, and pages fit a phone.
const PAGES = ['/', '/members', '/gym-owners', '/trainers', '/pricing', '/terms'];
const STALE = [/Club Road/i, /Custom quote/i, /Launch, Growth/i, /early access/i, /opening in stages/i];

for (const path of PAGES) {
  test(`${path} has no stale claims and no sideways scroll on a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await expect(page.locator('h1').first()).toBeVisible();
    const text = await page.locator('body').innerText();
    for (const re of STALE) expect(text, `${path} mentions ${re}`).not.toMatch(re);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test('pricing states the free model, the refundable deposit and the online fee', async ({ page }) => {
  await page.goto('/pricing');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Free for every gym.');
  const body = page.locator('main');
  await expect(body.getByText('₹5,000–₹10,000').first()).toBeVisible();
  await expect(body.getByText('3–4%').first()).toBeVisible();
  await expect(body.getByText(/refund/i).first()).toBeVisible();
});

test('home plays the explainer from a chapter', async ({ page }) => {
  await page.goto('/');
  const video = page.getByLabel('Gymmigo product explainer video');
  await expect(video).toHaveAttribute('poster', '/media/gymmigo-explainer-poster.jpg');
  await page.getByRole('navigation', { name: 'Video chapters' }).getByRole('button', { name: /Pricing/ }).click();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThanOrEqual(75);
  const media = await page.request.get('/media/gymmigo-explainer.mp4');
  expect(media.ok()).toBeTruthy();
});
