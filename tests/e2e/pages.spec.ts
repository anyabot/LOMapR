import { test, expect, Page } from './test';

// Smoke tests: every page renders its title and, where static, its main heading; a
// data-driven heading also proves public/local-data is being served.

type PageCase = {
  path: string;
  title: string | RegExp;   // expected document title
  heading?: string;         // main on-page heading (exact match), if stable
  text?: string;            // fallback: any stable visible text
};

const full = (title: string) => `${title} — Last Origin | LOMapR`;

const CASES: PageCase[] = [
  { path: '/',             title: /LOMapR/,                 heading: 'LOMapR' },
  { path: '/units',        title: full('Units'),                  heading: 'Units' },
  { path: '/npcs',         title: full('NPC Viewer'),             heading: 'NPC Viewer' },
  { path: '/equipment',    title: full('Equipment'),              heading: 'Equipment' },
  { path: '/enemies',      title: full('Enemy List'),             heading: 'Enemies' },
  { path: '/skins',        title: full('Skins'),                  heading: 'Skins' },
  { path: '/gacha',        title: /Gacha Simulator/,        heading: 'Gacha Simulator' },
  { path: '/team',         title: /Team Builder/,           heading: 'Team Builder' },
  { path: '/misc',         title: full('Misc Categorization'),    heading: 'Misc Categorization' },
  { path: '/sanctum',      title: full('Sanctum of Alteration') },
  { path: '/world',        title: full('World List') },
  { path: '/story',        title: full('Story'),                  heading: 'Story' },
  { path: '/iw',           title: full('Infinite War') },
  { path: '/exchange',     title: full('Exchange'),               heading: 'Exchange' },
  { path: '/changelog',    title: full("What's new"),             heading: "What's new" },
  // detail pages without params fall back to their list/empty state
  { path: '/units/detail', title: /./,                      text: 'Unit not found.' },
  { path: '/world/detail', title: full('Zone List') },
  { path: '/world/stage',  title: full('Stage List') },
  { path: '/iw/detail',    title: full('Infinite War') },
];

// Fail the test on an uncaught page error (React render crash, etc.).
function failOnPageError(page: Page) {
  const errors: Error[] = [];
  page.on('pageerror', (err) => errors.push(err));
  return errors;
}

for (const c of CASES) {
  test(`page ${c.path} renders`, { tag: '@smoke' }, async ({ page }) => {
    const errors = failOnPageError(page);

    // a global-data 404 or any 5xx means content is silently missing; kr/ misses are
    // legitimate (KR->global fallback)
    const badResponses: string[] = [];
    page.on('response', (r) => {
      const failed = r.status() >= 500
        || (r.status() >= 400 && r.url().includes('/global/'));
      if (failed) badResponses.push(`${r.status()} ${r.url()}`);
    });

    const response = await page.goto(c.path);
    expect(response?.status()).toBeLessThan(400);

    await expect(page).toHaveTitle(c.title);
    if (c.heading) {
      await expect(
        page.getByRole('heading', { name: c.heading, exact: true }).first(),
      ).toBeVisible({ timeout: 15_000 });
    }
    if (c.text) {
      await expect(page.getByText(c.text).first()).toBeVisible({ timeout: 15_000 });
    }

    // mobile-first rule: wide content belongs in its own overflowX="auto" wrapper
    // html/body clip overflow-x, so only body.scrollWidth reveals content cut off at the edge.
    const overflow = await page.evaluate(() => {
      const el = document.documentElement;
      return Math.max(el.scrollWidth, document.body.scrollWidth) - el.clientWidth;
    });
    expect(overflow, 'page body scrolls horizontally').toBeLessThanOrEqual(1);

    const links = await page.evaluate(() => ({
      unslashed: Array.from(new Set(Array.from(document.querySelectorAll('a[href^="/"]'), (a) => a.getAttribute('href')!)
        .filter((h) => { const path = h.split(/[?#]/)[0]; return !path.endsWith('/') && !/\.[^/]+$/.test(path); }))),
      nested: document.querySelectorAll('a a').length,
    }));
    // a link without the slash costs every visitor and crawler a redirect
    expect(links.unslashed, 'internal links without a trailing slash').toEqual([]);
    expect(links.nested, 'links nested inside links').toBe(0);

    expect(errors, errors.map((e) => e.message).join('\n')).toHaveLength(0);
    expect(badResponses, badResponses.join('\n')).toHaveLength(0);
  });
}

test('navigation has Home first, then Database, Tools and Site', async ({ page }) => {
  await page.goto('/');
  const navLink = (name: string) => page.getByRole('link', { name, exact: true }).and(page.locator(':not(.hub-glass-chip)'));
  const drawer = page.getByRole('button', { name: 'Menu', exact: true });
  const open = async (group: string) => {
    const button = page.getByRole('button', { name: group, exact: true });
    if (await button.isVisible()) await button.click();
  };
  if (await drawer.isVisible()) await drawer.click();
  else await open('Database');
  await expect(navLink('NPC Viewer')).toHaveAttribute('href', '/npcs/');
  await expect(navLink('Misc Categories')).toHaveAttribute('href', '/misc/');
  await expect(navLink('Exchange')).toHaveAttribute('href', '/exchange/');
  if (!(await drawer.isVisible())) await open('Tools');
  await expect(navLink('Gacha Simulator')).toHaveAttribute('href', '/gacha/');
  await expect(navLink('Team Builder')).toHaveAttribute('href', '/team/');
  await expect(navLink('Home').first()).toHaveAttribute('href', '/');
  if (!(await drawer.isVisible())) await open('Site');
  await expect(navLink("What's new")).toHaveAttribute('href', '/changelog/');
});
