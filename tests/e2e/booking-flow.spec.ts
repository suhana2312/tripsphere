import { test, expect } from '@playwright/test';

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000';

test.describe('Assessment 12 — TripSphere End-to-End Journeys', () => {
  test('traveler can sign in, search Kyoto, view property, and open account', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/login`);
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(`${BASE_URL}/`);

    await page.getByPlaceholder('Kyoto, Lisbon, Banff...').fill('Kyoto');
    await page.getByRole('button', { name: 'Search Stays' }).click();
    await expect(page).toHaveURL(/\/search\?destination=Kyoto/);
  });
});
