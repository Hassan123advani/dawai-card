// Shared by the end-to-end test and the screenshot maker. Uses the Chrome or Edge already on the computer.
import { chromium } from 'playwright-core';

export const URL_BASE = process.env.APP_URL ?? 'http://localhost:4173';

export async function openBrowser() {
  for (const channel of ['chrome', 'msedge']) {
    try {
      return await chromium.launch({ channel });
    } catch {
      /* try the next one */
    }
  }
  throw new Error('Install Google Chrome or Microsoft Edge to run this script.');
}

/** Reads a practice paper and saves it, the way a patient would. */
export async function addPrescription(page, sample) {
  await page.goto(`${URL_BASE}/patient/add?sample=${sample}`);
  await page.waitForSelector('.check-row', { timeout: 90_000 });
  const rows = await page.locator('.check-row').count();
  for (let i = 0; i < rows; i++) await page.locator('.check-row').nth(i).getByRole('button', { name: 'Matches the paper' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Save and start' }).click();
  await page.getByText('Your dose times are ready').waitFor();
  return rows;
}
