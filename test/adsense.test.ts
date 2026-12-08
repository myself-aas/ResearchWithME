import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GET as getAdsTxt } from '@/app/ads.txt/route';
import {
  ADSENSE_ADS_TXT_LINE,
  ADSENSE_CLIENT_ID,
  ADSENSE_PUBLISHER_ID,
  ADSENSE_SCRIPT_SRC,
  isAdSenseRoute,
  isIsolatedAssistantRoute,
} from '@/lib/adsense';

describe('Google AdSense configuration & verification artifacts', () => {
  it('pins the publisher ID, client ID, script URL and ads.txt seller line', () => {
    expect(ADSENSE_PUBLISHER_ID).toBe('pub-3421664752658150');
    expect(ADSENSE_CLIENT_ID).toBe('ca-pub-3421664752658150');
    expect(ADSENSE_SCRIPT_SRC).toBe(
      'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3421664752658150',
    );
    expect(ADSENSE_ADS_TXT_LINE).toBe(
      'google.com, pub-3421664752658150, DIRECT, f08c47fec0942fa0',
    );
  });

  it('serves /ads.txt via a static route handler with the authorized Google seller line', async () => {
    const response = getAdsTxt();
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/plain');
    expect(response.headers.get('cache-control')).toContain('max-age=3600');
    expect((await response.text()).trim()).toBe(ADSENSE_ADS_TXT_LINE);
  });

  it('declares google-adsense-account metadata in the root layout', () => {
    const layoutSource = readFileSync(join(process.cwd(), 'app', 'layout.tsx'), 'utf8');
    expect(layoutSource).toContain("'google-adsense-account': ADSENSE_CLIENT_ID");
    expect(layoutSource).toContain('<AdSenseScript />');
  });

  it('discloses Google AdSense data practices and opt-outs in /privacy', () => {
    const privacySource = readFileSync(join(process.cwd(), 'app', 'privacy', 'page.tsx'), 'utf8');
    expect(privacySource).toContain('ADSENSE_CLIENT_ID');
    expect(privacySource).toContain('DoubleClick');
    expect(privacySource).toContain('https://adssettings.google.com');
    expect(privacySource).toContain('https://www.aboutads.info/choices/');
    expect(privacySource).toContain('https://www.youronlinechoices.eu/');
    expect(privacySource).toContain('/ads.txt');
    expect(privacySource).not.toMatch(/No advertising is served today/i);
  });

  it('enables AdSense only on public editorial routes and excludes /assistant, /search and non-content routes', () => {
    for (const allowed of [
      '/',
      '/blog',
      '/blog/welcome-to-the-new-researchwithme',
      '/tags',
      '/tags/reproducibility',
      '/about',
      '/contact',
      '/privacy',
      '/lab',
    ]) {
      expect(isAdSenseRoute(allowed), `${allowed} should load AdSense`).toBe(true);
    }

    for (const excluded of [
      '/assistant',
      '/assistant/thread',
      '/search',
      '/lab/genui',
      '/definitely-not-a-page',
      '/api/health',
      '/mcp',
    ]) {
      expect(isAdSenseRoute(excluded), `${excluded} must NOT load AdSense`).toBe(false);
    }

    expect(isIsolatedAssistantRoute('/assistant')).toBe(true);
    expect(isIsolatedAssistantRoute('/assistant/sub')).toBe(true);
    expect(isIsolatedAssistantRoute('/')).toBe(false);
    expect(isIsolatedAssistantRoute('/blog')).toBe(false);
  });
});
