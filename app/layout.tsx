import type { Metadata, Viewport } from 'next';
import './globals.css';
import { semanticDark, semanticLight } from '@/tokens/generated/tokens';
import { fontFiles } from '@/src/generated/media';
import { THEME_INIT_SCRIPT } from '@/lib/theme';
import { ADSENSE_CLIENT_ID } from '@/lib/adsense';
import AdSenseScript from '@/components/ads/AdSenseScript';
import { absoluteUrl, SITE_DESCRIPTION, SITE_URL } from '@/lib/seo';
import { AUTHOR, SITE } from '@/lib/site';

// Two self-hosted variable fonts: Newsreader for essay text and headlines,
// Inter for navigation and interface. Mono text uses the system stack.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE.name} — research papers and open code`,
    template: `%s | ${SITE.name}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE.name,
  authors: [{ name: AUTHOR.name, url: absoluteUrl('/about') }],
  creator: AUTHOR.name,
  publisher: AUTHOR.name,
  // No `keywords` meta tag: it is ignored by search engines and every real
  // signal already comes from the visible text and structured data.
  alternates: {
    canonical: '/',
    types: { 'application/rss+xml': SITE.feedPath },
  },
  openGraph: {
    title: `${SITE.name} — research papers and open code`,
    description: SITE_DESCRIPTION,
    url: absoluteUrl('/'),
    siteName: SITE.name,
    type: 'website',
    locale: SITE.locale,
    images: [{ url: absoluteUrl('/opengraph-image'), width: 1200, height: 630, alt: SITE.name }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE.name} — research papers and open code`,
    description: SITE_DESCRIPTION,
    images: [absoluteUrl('/opengraph-image')],
  },
  robots: {
    index: true,
    follow: true,
    'max-image-preview': 'large',
    'max-snippet': -1,
  },
  formatDetection: { telephone: false, email: false, address: false },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon-32x32.png', type: 'image/png', sizes: '32x32' },
      { url: '/favicon-16x16.png', type: 'image/png', sizes: '16x16' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  category: 'education',
  other: {
    'google-adsense-account': ADSENSE_CLIENT_ID,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: semanticLight.canvas },
    { media: '(prefers-color-scheme: dark)', color: semanticDark.canvas },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <head>
        {Object.values(fontFiles).map(href => <link key={href} rel="preload" href={href} as="font" type="font/woff2" crossOrigin="anonymous" />)}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <link rel="sitemap" type="application/xml" title="Sitemap" href="/sitemap.xml" />
        <link rel="describedby" type="text/plain" title="llms.txt" href="/llms.txt" />
        <link rel="api-catalog" type="application/linkset+json" title="API Catalog" href="/.well-known/api-catalog" />
      </head>
      <body className="bg-canvas font-sans text-ink antialiased" suppressHydrationWarning>
        <a
          href="#main-content"
          className="sr-only left-[max(1rem,env(safe-area-inset-left))] top-[max(1rem,env(safe-area-inset-top))] z-[100] rounded-md bg-brand px-4 py-2 text-sm font-semibold text-on-primary focus:not-sr-only focus:fixed"
        >
          Skip to main content
        </a>
        <div className="flex min-h-screen flex-col">{children}</div>
        <AdSenseScript />
      </body>
    </html>
  );
}
