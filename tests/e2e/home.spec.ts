import { test, expect } from './test';

test.describe('/', () => {
  test('section cards navigate to their pages', { tag: '@smoke' }, async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'LOMapR', exact: true, level: 1 })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('link', { name: /^Units Playable units/ }).click();
    await expect(page).toHaveURL(/\/units\/$/);
    await expect(page.getByRole('heading', { name: 'Units', exact: true })).toBeVisible({ timeout: 15_000 });
  });

  test('hero and every section card show a picture', async ({ page }) => {
    await page.goto('/');
    const art = page.locator('.hub-hero__art, .hub-art-tile__art');
    await expect(art).toHaveCount(9, { timeout: 15_000 });
    await page.locator('.hub-art-grid').scrollIntoViewIfNeeded();
    await expect.poll(() => art.evaluateAll((imgs) => imgs.filter((i) => (i as HTMLImageElement).naturalWidth > 0).length)).toBe(9);
  });

  test('related sites section lists external links', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Related Sites' })).toBeVisible({ timeout: 15_000 });
    const wiki = page.getByRole('link', { name: /English Last Origin Wiki/ });
    await expect(wiki).toBeVisible();
    await expect(wiki).toHaveAttribute('href', /lastorigin\.fandom\.com/);
  });

  test('the current event banner does not push the section cards down', async ({ page }) => {
    let release!: () => void;
    const loaded = new Promise<void>((resolve) => { release = resolve; });
    await page.route('**/global/world.json', async (route) => { await loaded; await route.continue(); });
    await page.goto('/');
    const card = page.getByRole('link', { name: /^Units Playable units/ });
    await expect(card).toBeVisible();
    const before = (await card.boundingBox())!.y;
    release();
    const banner = page.getByText('Current Event', { exact: true });
    await banner.waitFor({ timeout: 15_000 }).catch(() => {});
    test.skip(!(await banner.isVisible()), 'no current event in the data');
    expect((await card.boundingBox())!.y).toBe(before);
  });
});
