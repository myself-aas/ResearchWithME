import { test, expect } from '@playwright/test';

for (const width of [320, 390, 768, 1024, 1280]) {
  test(`editorial cards fit their content and viewport at ${width}px`, async ({ page }) => {
    await page.route('https://pagead2.googlesyndication.com/**', route =>
      route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stubbed adsbygoogle */' }),
    );
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/', '/blog', '/tags']) {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const cards = page.locator('.r-editorial');
      expect(await cards.count()).toBeGreaterThan(0);
      const clipped = await cards.evaluateAll(elements => elements.filter(card => {
        const content = card.querySelector('.r-editorial-content')!.getBoundingClientRect();
        const bounds = card.getBoundingClientRect();
        return content.top < bounds.top - 1 || content.bottom > bounds.bottom + 1 || content.left < bounds.left - 1 || content.right > bounds.right + 1;
      }).length);
      expect(clipped, path).toBe(0);
    }
  });
}

test('long content remains visible, links remain separate, and focus is visible', async ({ page }) => {
  await page.route('https://pagead2.googlesyndication.com/**', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stubbed adsbygoogle */' }),
  );
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/blog');
  const card = page.locator('article.r-editorial').first();
  await card.locator('.r-editorial-title').evaluate(node => { node.textContent = 'A long explanation of research. '.repeat(30); });
  const result = await card.evaluate(element => {
    const card = element.getBoundingClientRect();
    const content = element.querySelector('.r-editorial-content')!.getBoundingClientRect();
    return { contained: content.top >= card.top - 1 && content.bottom <= card.bottom + 1, nested: !!element.querySelector('a a') };
  });
  expect(result.contained).toBe(true);
  expect(result.nested).toBe(false);
  const action = card.getByRole('link', { name: /^Read article:/ });
  await action.focus();
  await expect(action).toBeFocused();
  expect(await action.evaluate(element => getComputedStyle(element).outlineStyle)).not.toBe('none');
});
