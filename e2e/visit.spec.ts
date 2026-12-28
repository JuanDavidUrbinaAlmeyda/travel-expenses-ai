import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const totals = (page: Page) => page.getByRole('region', { name: 'Totals and actions' });

/** On a phone the list and the receipt are separate screens. */
async function backToList(page: Page, isMobile: boolean) {
  if (isMobile) await page.getByRole('button', { name: 'All receipts' }).click();
}

test('a visitor adds, corrects, submits and approves', async ({ page, isMobile }) => {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Site visit, Denver' })).toBeVisible();

  // The dinner has wine in it, so part of it is deducted.
  await page.getByRole('button', { name: /^Dinner Includes wine/ }).click();
  await expect(page.getByRole('heading', { name: 'Harbor Lantern Grill' })).toBeVisible();
  await expect(page.getByText('Not covered by the policy: House red wine x2.')).toBeVisible();
  await expect(totals(page)).toContainText('$280.50');

  // The totals follow what is typed, before it is saved.
  await page.getByLabel('Total', { exact: true }).fill('54.00');
  await expect(totals(page)).toContainText('$270.50');
  await page.getByLabel('Total', { exact: true }).fill('fifty');
  await page.getByLabel('Total', { exact: true }).press('Enter');
  await expect(page.getByText('Enter an amount like 64.00.')).toBeVisible();
  await page.getByLabel('Total', { exact: true }).fill('64');
  await page.getByLabel('Total', { exact: true }).press('Enter');
  await backToList(page, isMobile);

  // The model was unsure of the hotel's number until a person confirms it.
  await page.getByRole('button', { name: /The Quaking Aspen Inn/ }).click();
  await page.getByRole('button', { name: 'It’s right' }).click();
  await expect(page.getByText('Checked by hand')).toBeVisible();
  await backToList(page, isMobile);

  await page.getByRole('button', { name: 'Submit for approval' }).click();
  await page.getByRole('button', { name: 'Continue as the approver' }).click();
  await expect(page.getByRole('heading', { name: 'Site visit, Denver' })).toBeVisible();
  await page.getByRole('button', { name: 'Approve $280.50' }).click();
  await expect(page.getByRole('navigation', { name: 'Trips' }).getByText('Approved')).toBeVisible();
  expect(problems).toEqual([]);
});

test('a duplicate blocks the trip until it is removed', async ({ page, isMobile }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Dinner Includes wine/ }).click();
  await expect(page.getByRole('heading', { name: 'Harbor Lantern Grill' })).toBeVisible();
  await backToList(page, isMobile);
  await page.getByRole('button', { name: /^Dinner, second photo/ }).click();
  await expect(page.getByText('This receipt is already in the trip.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit for approval' })).toBeDisabled();
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('button', { name: 'Submit for approval' })).toBeEnabled();
});

test('a returned trip shows the note to the employee', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Submit for approval' }).click();
  await page.getByRole('button', { name: 'Continue as the approver' }).click();
  await page.getByRole('button', { name: 'Return', exact: true }).click();
  await page.getByLabel('What does Maya need to fix?').fill('The hotel number looks wrong');
  await page.getByRole('button', { name: 'Return trip' }).click();
  await page.getByText('Employee').click();
  await expect(page.getByText('The hotel number looks wrong').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit again' })).toBeEnabled();
});

test('the screens are accessible and nothing overflows sideways', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Site visit, Denver' })).toBeVisible();
  const check = async () => expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  await check();
  await page.getByRole('button', { name: /^Dinner Includes wine/ }).click();
  await expect(page.getByRole('heading', { name: 'Harbor Lantern Grill' })).toBeVisible();
  await check();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
