import { test, expect, Page } from './test';

const siteNav = async (page: Page) => {
  const toggle = page.getByRole('button', { name: 'Menu', exact: true });
  if (await toggle.isVisible()) {
    await toggle.click();
    return page.getByRole('dialog');
  }
  return page.locator('.hub-sidebar');
};

test.describe('site navigation', () => {
  const LINKS: [string, RegExp][] = [
    ['Units', /\/units\/$/],
    ['Skins', /\/skins\/$/],
    ['Equipment', /\/equipment\/$/],
    ['World', /\/world\/$/],
    ['Story', /\/story\/$/],
    ['Sanctum', /\/sanctum\/$/],
    ['Enemies', /\/enemies\/$/],
    ['Infinite War', /\/iw\/$/],
  ];
  for (const [name, url] of LINKS) {
    test(`nav link ${name} navigates without a reload`, async ({ page }) => {
      await page.goto('/');
      await page.evaluate(() => { (window as any).__spa = true; });
      const nav = await siteNav(page);
      await nav.getByRole('link', { name, exact: true }).filter({ visible: true }).first().click();
      await expect(page).toHaveURL(url);
      expect(await page.evaluate(() => (window as any).__spa)).toBe(true);
    });
  }

  test('back returns to the previous page', async ({ page }) => {
    await page.goto('/');
    const nav = await siteNav(page);
    await nav.getByRole('link', { name: 'Units', exact: true }).filter({ visible: true }).first().click();
    await expect(page).toHaveURL(/\/units\/$/);
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'LOMapR', exact: true }).first()).toBeVisible({ timeout: 15_000 });
  });

  test('the top bar stays on screen while the page scrolls', async ({ page }) => {
    await page.goto('/units');
    await expect(page.getByRole('heading', { name: 'Units', exact: true })).toBeVisible({ timeout: 15_000 });
    await page.mouse.wheel(0, 2000);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
    expect(await page.locator('.hub-bar').evaluate((el) => el.getBoundingClientRect().top)).toBe(0);
  });

  test('quick search finds a unit by name and lists the units a query matches', async ({ page }) => {
    await page.goto('/');
    const box = page.locator('dialog[open]');
    await expect(async () => {
      if (!(await box.isVisible())) await page.keyboard.press('Control+k');
      await expect(box).toBeVisible({ timeout: 500 });
    }).toPass({ timeout: 15_000 });
    await page.keyboard.type('griffon');
    await expect(box.getByText('P/A-00 Griffon', { exact: true })).toBeVisible({ timeout: 15_000 });
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/units\/Char_BR_PA00EL_N\/$/);
    await page.keyboard.press('Control+k');
    await page.keyboard.type('role:defender buff:barrier');
    await expect(box.getByText(/units: role Defender and buff Barrier/)).toBeVisible({ timeout: 15_000 });
  });

  test('unknown path renders the 404 page', async ({ page }) => {
    const response = await page.goto('/no-such-page');
    expect(response?.status()).toBe(404);
    await expect(page.getByText('Page not found', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Units', exact: true }).last()).toHaveAttribute('href', '/units/');
  });
});
