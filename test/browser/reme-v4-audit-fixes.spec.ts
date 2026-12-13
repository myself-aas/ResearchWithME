import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const article = '/blog/prithvi-eo-2-0-multi-temporal-foundation-model';

for (const colorScheme of ['light', 'dark'] as const) {
  test(`article controls and MDX are accessible in ${colorScheme}`, async ({ page }) => {
    await page.route('https://pagead2.googlesyndication.com/**', route =>
      route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stubbed adsbygoogle */' }),
    );
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(article);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations).toEqual([]);
    const group = page.getByRole('group', { name: 'Released checkpoints' });
    const selected = group.getByRole('radio', { checked: true });
    await expect(selected).toBeChecked();
    const initiallySelected = await selected.inputValue();
    await selected.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(group.locator(`input[value="${initiallySelected}"]`)).not.toBeChecked();
    await expect(group.getByRole('radio', { checked: true })).toHaveCount(1);
    const tasks = page.locator('.task-list-item input[type=checkbox]');
    expect(await tasks.count()).toBeGreaterThan(0);
    for (const task of await tasks.all()) expect(await task.getAttribute('aria-label')).toBeTruthy();
    const code = page.getByRole('region', { name: 'Code block, scroll horizontally to read' }).first();
    await code.focus();
    await expect(code).toBeFocused();
    expect(await code.evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe('none');
  });
}

for (const width of [320, 390]) {
  test(`200% text reflows at ${width}px`, async ({ page }) => {
    await page.route('https://pagead2.googlesyndication.com/**', route =>
      route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stubbed adsbygoogle */' }),
    );
    await page.setViewportSize({ width, height: 844 });
    for (const path of ['/', article, '/tags']) {
      await page.goto(path);
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width);
      if (path === '/') {
        const range = page.locator('[data-slot="figure.frame"] input[type="range"]');
        const figure = page.locator('[data-slot="figure.frame"] figure');
        const rb = await range.boundingBox();
        const fb = await figure.boundingBox();
        expect(rb).not.toBeNull(); expect(fb).not.toBeNull();
        expect(rb!.width).toBeGreaterThan(100);
        expect(rb!.x + rb!.width).toBeLessThanOrEqual(fb!.x + fb!.width);
      }
    }
  });
}

test('topic index stays compact and cards retain meaningful links', async ({ page }) => {
  await page.route('https://pagead2.googlesyndication.com/**', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stubbed adsbygoogle */' }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/tags');
  const cards = page.locator('.r-editorial-topic-compact');
  const cardCount = await cards.count();
  expect(cardCount).toBeGreaterThan(20);
  const cardHeights = await cards.evaluateAll(elements => elements.map(el => el.getBoundingClientRect().height));
  expect(Math.max(...cardHeights)).toBeLessThan(180);
  // At this mobile width each topic occupies one row. Allow 180px per card,
  // the 12px row gap, and 1200px for the header, footer, and page chrome.
  // A fixed page-height limit would eventually fail as new topics are added.
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThan(1200 + cardCount * 192);
  await expect(cards.first().getByText('Explore topic')).toBeVisible();
  await page.goto('/blog');
  const essay = page.locator('article.r-editorial').first();
  const title = await essay.locator('h3').innerText();
  await expect(essay.getByRole('link', { name: `Read article: ${title}` })).toBeVisible();
});

test('editorial variants request appropriately sized images', async ({ page, browser }) => {
  await page.route('https://pagead2.googlesyndication.com/**', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stubbed adsbygoogle */' }),
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/blog');
  const card = page.locator('article.r-editorial').first();
  const image = card.locator('img').first();
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  // PostCover serves local covers via <picture> with pre-cropped variant files,
  // so currentSrc is a direct file path with no `w` query parameter. Use the
  // image's naturalWidth instead, which works for both <picture> variants and
  // Next.js Image optimized URLs.
  const result = await image.evaluate((img: HTMLImageElement) => ({ request: img.naturalWidth, display: img.getBoundingClientRect().width }));
  expect(result.request).toBeGreaterThanOrEqual(result.display);
  // The first topic cover shares its source file with the archive grid above,
  // so a warm HTTP cache keeps the larger already-fetched candidate instead of
  // re-selecting from srcset. Measure the compact selection cold, isolated.
  const cold = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const fresh = await cold.newPage();
  await fresh.route('https://pagead2.googlesyndication.com/**', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stubbed adsbygoogle */' }),
  );
  await fresh.goto('/tags');
  const topicImage = fresh.locator('.r-editorial-topic-compact img').first();
  await expect.poll(() => topicImage.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  const topic = await topicImage.evaluate((img: HTMLImageElement) => ({ request: img.naturalWidth, display: img.getBoundingClientRect().width }));
  expect(topic.request).toBeGreaterThanOrEqual(topic.display);
  // Compact topic cards use the same pre-cropped variant file but display it
  // small; verify the rendered width stays compact rather than the requested
  // file width (which is the full variant dimension).
  expect(topic.display).toBeLessThan(384);
  await cold.close();
});

test('compact topic cards remain readable in forced colors and print', async ({ page }) => {
  await page.route('https://pagead2.googlesyndication.com/**', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stubbed adsbygoogle */' }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  for (const mode of ['forced', 'print'] as const) {
    await page.emulateMedia(mode === 'forced' ? { forcedColors: 'active', media: 'screen' } : { forcedColors: 'none', media: 'print' });
    await page.goto('/tags');
    const card = page.locator('.r-editorial-topic-compact').first();
    const content = card.locator('.r-editorial-content');
    await expect(content).toBeVisible();
    const [cardBounds, contentBounds] = await Promise.all([card.boundingBox(), content.boundingBox()]);
    expect(contentBounds!.width / cardBounds!.width).toBeGreaterThan(0.95);
  }
});

test('high-density images are requested at an appropriate width', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.route('https://pagead2.googlesyndication.com/**', route =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stubbed adsbygoogle */' }),
  );
  await page.goto(`${baseURL}/blog`);
  const image = page.locator('article.r-editorial img').first();
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  // PostCover serves local covers via <picture> with pre-cropped variant files.
  // Chromium's decode-scale heuristic caps naturalWidth at the viewport width for
  // <picture> sources, so naturalWidth cannot reflect the requested resolution at
  // 2x devicePixelRatio. Measure the *requested* width instead: the width
  // descriptor of the <source> whose srcset URL matches the image's currentSrc.
  const { request, width } = await image.evaluate((img: HTMLImageElement) => {
    const picture = img.closest('picture');
    let requested = img.naturalWidth;
    if (picture) {
      const current = img.currentSrc;
      for (const source of Array.from(picture.querySelectorAll('source'))) {
        const srcset = source.getAttribute('srcset') ?? '';
        for (const candidate of srcset.split(',')) {
          const [url, descriptor] = candidate.trim().split(/\s+/);
          if (url && new URL(url, document.baseURI).href === current) {
            const w = descriptor?.match(/(\d+)w/)?.[1];
            if (w) requested = Number(w);
            break;
          }
        }
      }
    }
    return { request: requested, width: img.getBoundingClientRect().width };
  });
  expect(request).toBeGreaterThanOrEqual(width * 2);
  await context.close();
});
