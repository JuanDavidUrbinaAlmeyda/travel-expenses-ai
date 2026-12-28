import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function enter(page: Page, name = 'Maya Torres') {
  await page.goto('/');
  await page.getByRole('button', { name: new RegExp(name) }).click();
  await expect(page.getByRole('heading', { level: 1, name: name === 'Maya Torres' ? 'Maya’s trips' : 'Approvals' })).toBeVisible();
}

async function openDenver(page: Page) {
  await enter(page);
  await page.getByRole('link', { name: 'Site visit, Denver' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Site visit, Denver' })).toBeVisible();
}

async function add(page: Page, sample: RegExp) {
  await page.getByRole('button', { name: 'Add receipt' }).click();
  await page.getByRole('button', { name: sample }).click();
  await expect(page.getByRole('button', { name: 'Done' }).or(page.getByRole('button', { name: 'Remove' })).first()).toBeVisible();
}

const settlement = (page: Page) => page.getByRole('region', { name: 'Settlement' });

test('a visitor adds, corrects, submits and approves', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  await openDenver(page);

  // The dinner has wine in it, so part of it is deducted.
  await add(page, /^Dinner Includes wine/);
  await expect(page.getByRole('heading', { level: 1, name: 'Harbor Lantern Grill' })).toBeVisible();
  await expect(page.getByText('Not covered by the policy: House red wine x2.')).toBeVisible();

  const total = page.getByLabel('Total', { exact: true });
  await total.fill('fifty');
  await total.press('Enter');
  await expect(page.getByText('Enter an amount like 64.00.')).toBeVisible();
  // The rules follow what is typed, before it is saved: 90 minus the wine is over the 60 limit.
  await total.fill('90');
  await expect(page.getByText('Meals this day go over the $60.00 limit.')).toBeVisible();
  await total.fill('64');
  await total.press('Enter');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(settlement(page)).toContainText('$303.00');

  // The reading was unsure of the hotel's number until a person confirms it.
  await page.getByRole('link', { name: /The Quaking Aspen Inn/ }).click();
  await page.getByRole('button', { name: 'It’s right' }).click();
  await expect(page.getByText('Checked by hand')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();

  await page.getByRole('button', { name: 'Submit for approval' }).click();
  await page.getByRole('button', { name: 'Continue as Daniel, the approver' }).click();
  await page.getByRole('button', { name: 'Approve $303.00' }).click();
  await expect(settlement(page).getByText('Approved')).toBeVisible();
  expect(problems).toEqual([]);
});

test('a duplicate blocks the trip until it is removed', async ({ page }) => {
  await openDenver(page);
  await add(page, /^Dinner Includes wine/);
  await page.getByRole('button', { name: 'Done' }).click();
  await add(page, /^Dinner, second photo/);
  await expect(page.getByText('This receipt is already in the trip.')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: 'Submit for approval' })).toBeDisabled();
  await page.getByRole('link', { name: /This receipt is already in the trip/ }).click();
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('button', { name: 'Submit for approval' })).toBeEnabled();
});

test('a returned trip shows the note to the employee', async ({ page }) => {
  await openDenver(page);
  await page.getByRole('button', { name: 'Submit for approval' }).click();
  await page.getByRole('button', { name: 'Continue as Daniel, the approver' }).click();
  await page.getByRole('button', { name: 'Return to Maya' }).click();
  await page.getByLabel('What does Maya need to fix?').fill('The hotel number looks wrong');
  await page.getByRole('button', { name: 'Return trip' }).click();
  await page.getByRole('button', { name: 'Continue as Maya, the employee' }).click();
  await expect(page.getByText('The hotel number looks wrong')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit again' })).toBeEnabled();
});

test('signing in with an account, reloading, and signing out', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Email').fill('priya@northvale.example');
  await page.getByLabel('Password').fill('not-this-one');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('The email or the password isn’t right.')).toBeVisible();
  await page.getByLabel('Password').fill('demo-2026');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('link', { name: 'Supplier audit, Austin' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Supplier audit, Austin' })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByLabel('Email')).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel('Email')).toBeVisible();
});

test('starting over brings the sample trips back', async ({ page }) => {
  await openDenver(page);
  await page.getByRole('button', { name: 'Submit for approval' }).click();
  await page.getByRole('link', { name: 'Policy' }).click();
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start over' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.getByRole('link', { name: 'Trips' }).click();
  await page.getByRole('link', { name: 'Site visit, Denver' }).click();
  await expect(page.getByRole('button', { name: 'Submit for approval' })).toBeEnabled();
});

test('the screens are accessible and nothing overflows sideways', async ({ page }) => {
  // Entrances and count-ups end at once, so colors are measured in their final state.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const check = async (screen: string) => {
    await page.waitForTimeout(150);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${screen}, ${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), screen).toBeLessThanOrEqual(0);
  };
  await page.goto('/');
  await expect(page.getByLabel('Email')).toBeVisible();
  await check('sign in');
  await openDenverFrom(page);
  await check('trip');
  await page.getByRole('button', { name: 'History' }).click();
  await check('history');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Add receipt' }).click();
  await check('add');
  await page.getByRole('button', { name: /^Dinner Includes wine/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Harbor Lantern Grill' })).toBeVisible();
  await check('receipt');
  await page.getByRole('link', { name: 'Policy' }).click();
  await check('policy');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await enter(page, 'Daniel Okafor');
  await check('approvals');

  async function openDenverFrom(p: Page) {
    await p.getByRole('button', { name: /Maya Torres/ }).click();
    await expect(p.getByRole('heading', { level: 1, name: 'Maya’s trips' })).toBeVisible();
    await check('home');
    await p.getByRole('link', { name: 'Site visit, Denver' }).click();
    await expect(p.getByRole('heading', { level: 1, name: 'Site visit, Denver' })).toBeVisible();
  }
});
