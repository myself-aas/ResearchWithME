import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Full-site CLS certification (v4.1 brief Gate 3 / audit item 6).
 *
 * Measures Cumulative Layout Shift with the standard `layout-shift`
 * PerformanceObserver (buffered, so shifts before the observer attaches are
 * counted) across the site's route templates at the mobile width, including
 * an actual assistant streaming interaction — the "streaming GenUI" case the
 * brief calls out. The bounded GenUI status fixture is certified separately
 * in reme-v41.spec.ts; this file covers every template the site serves.
 *
 * Threshold: CLS < 0.05 on every route, worst-case across the suite.
 */

const BASE = process.env.DESIGN_BASE_URL ?? 'http://127.0.0.1:3101';

async function measureCls(page: Page, url: string, interact?: (page: Page) => Promise<void>) {
  await page.route('https://pagead2.googlesyndication.com/**', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* deterministic CLS stub */' }),
  );
  await page.addInitScript(() => {
    (window as unknown as { __cls: number }).__cls = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & { hadRecentInput?: boolean; value?: number };
        if (!shift.hadRecentInput) (window as unknown as { __cls: number }).__cls += shift.value ?? 0;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  if (interact) await interact(page);
  await page.waitForTimeout(1200);
  return page.evaluate(() => (window as unknown as { __cls: number }).__cls);
}

const routes: [string, string, ((page: Page) => Promise<void>)?][] = [
  ['/', 'landing'],
  ['/blog', 'blog index'],
  ['/blog/welcome-to-the-new-researchwithme', 'article'],
  ['/tags', 'tags'],
  ['/about', 'about'],
  ['/search?q=benchmark', 'search'],
  ['/lab', 'figure lab'],
  ['/lab/genui', 'genui catalog'],
  ['/assistant', 'assistant'],
  ['/definitely-not-a-page', 'not-found'],
];

test.describe('full-site CLS at 390px', () => {
  for (const [path, label] of routes) {
    test(`${label} stays below 0.05 CLS`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      const cls = await measureCls(page, BASE + path);
      expect(cls, `${label} CLS`).toBeLessThan(0.05);
    });
  }

  test('assistant streaming interaction stays below 0.05 CLS', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const cls = await measureCls(page, BASE + '/assistant', async (p) => {
      const input = p.locator('textarea, input[type="text"]').first();
      await expect(input).toBeVisible();
      await input.fill('What is Prithvi?');
      await p.keyboard.press('Enter');
    });
    expect(cls, 'assistant streaming CLS').toBeLessThan(0.05);
  });
});
