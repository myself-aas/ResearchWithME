import type { Metadata } from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/layout/SiteHeader';
import SiteFooter from '@/components/layout/SiteFooter';
import { pageMetadata } from '@/lib/seo';
import { jsonLdScript, webPageJsonLd } from '@/lib/seo/jsonld';
import { AUTHOR, CONTACT, SITE } from '@/lib/site';

const description =
  'What ResearchWithMe stores and what it does not: no accounts, no analytics, and no advertising today — plus the exact disclosures that would apply if advertising is ever enabled, one theme preference, memory-only archive chat, and the hosting that keeps it online.';

export const metadata: Metadata = pageMetadata({
  title: 'Privacy',
  description,
  path: '/privacy',
});

const updated = '2026-12-01';

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(webPageJsonLd({ name: 'Privacy', description, path: '/privacy' })),
        }}
      />
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 pb-8 pt-12 sm:px-6 lg:px-8">
        <header className="border-b border-line pb-8">
          <p className="font-mono text-[0.6875rem] uppercase tracking-wider text-ink-secondary">Privacy</p>
          <h1 className="mt-3 font-serif text-[clamp(2.25rem,5vw,3.5rem)] font-bold leading-[1.05] tracking-[-0.03em] text-ink text-balance">
            Today, this site does not want your data.
          </h1>
          <p className="mt-5 max-w-2xl font-sans text-lg leading-relaxed text-ink-secondary">
            {SITE.name} is a static blog. There is no account system, no comment section, no newsletter, and
            no analytics script. This page lists the few things that are still technically true when you
            read it — and, in one clearly marked section, exactly what would change if this site ever
            serves advertising, because a privacy page that stops being true at monetization is not a
            privacy page.
          </p>
          <p className="mt-4 font-mono text-xs text-ink-secondary">
            Last updated <time dateTime={updated}>{updated}</time>
          </p>
        </header>

        <section aria-labelledby="stores-heading" className="mt-10">
          <h2 id="stores-heading" className="font-serif text-2xl font-bold tracking-tight text-ink">
            What is stored in your browser
          </h2>
          <div className="mt-4 space-y-4 font-sans text-base leading-relaxed text-ink-secondary">
            <p>
              Your theme preference, always. Choosing light, dark, or system writes a single localStorage
              entry (key <code className="font-mono text-sm text-ink">rwm-theme</code>) so the page does not
              flash the wrong colours on your next visit. It never leaves your device, and clearing site data
              removes it.
            </p>
            <p>
              The archive assistant keeps conversations in memory in the current tab. It does not create an anonymous identity, sync threads, or store session tokens. An older version described optional cloud sync; this build does not enable it.
            </p>
            <p>
              Today there are no cookies from this site: no session identifier, no consent banner, and no
              fingerprinting script. If advertising is ever enabled, Google and its partners set their own
              — the 
              <a href="#ads-heading" className="text-brand-text underline underline-offset-4 hover:text-brand-pressed">
                advertising section
              </a> 
              below lists each disclosure and its opt-out links.
            </p>
          </div>
        </section>

        <section aria-labelledby="collect-heading" className="mt-10">
          <h2 id="collect-heading" className="font-serif text-2xl font-bold tracking-tight text-ink">
            What is not collected
          </h2>
          <ul className="mt-4 space-y-3 font-sans text-base leading-relaxed text-ink-secondary">
            <li>
              <strong className="font-semibold text-ink">No analytics.</strong> The site ships zero third-party
              scripts, so there is no page-view counter, heat map, or session recording.
            </li>
            <li>
              <strong className="font-semibold text-ink">No advertising or trackers today.</strong> 
              Nothing on the page follows you to another site. If that changes, the 
              <a href="#ads-heading" className="text-brand-text underline underline-offset-4 hover:text-brand-pressed">
                advertising section
              </a> 
              states what would be set and how to opt out.
            </li>
            <li>
              <strong className="font-semibold text-ink">No accounts.</strong> You cannot sign in, because
              there is nothing to sign in to.
            </li>
            <li>
              <strong className="font-semibold text-ink">Search typing stays local.</strong> The index is searched
              in your browser, but submitting the form or opening or reloading a search URL sends its query
              to the site and hosting provider as part of the URL.
            </li>
          </ul>
        </section>

        <section aria-labelledby="assistant-heading" className="mt-10 border-t border-line pt-10">
          <h2 id="assistant-heading" className="font-serif text-2xl font-bold tracking-tight text-ink">
            The archive assistant
          </h2>
          <div className="mt-4 space-y-4 font-sans text-base leading-relaxed text-ink-secondary">
            <p>
              The <Link href="/assistant" className="text-brand-text underline underline-offset-4 hover:text-brand-pressed">assistant page</Link>{' '}
              builds every answer on your device from the build-time search index. Answers quote published essays rather than being generated by a language model. Questions and conversations are not uploaded. The conversation ends when you close or reload the tab.
            </p>
            <p>
              The optional on-device model is not installed. The device-support check tests browser capabilities only: it does not download weights, start inference, or contact a cloud service. Search remains available without the assistant runtime.
            </p>
          </div>
        </section>

        <section aria-labelledby="hosting-heading" className="mt-10">
          <h2 id="hosting-heading" className="font-serif text-2xl font-bold tracking-tight text-ink">
            What the hosting provider sees
          </h2>
          <div className="mt-4 space-y-4 font-sans text-base leading-relaxed text-ink-secondary">
            <p>
              The site runs on Cloudflare Workers, which necessarily processes the request it is answering:
              IP address, user agent, requested URL, and timestamp, kept in operational logs for security and
              abuse handling under Cloudflare&apos;s own policy. That happens at the edge, before this
              application runs, and no application-level database records it.
            </p>
            <p>
              Fonts are self-hosted, so no font request leaves for a third party. Feeds and the sitemap are
              static files.
            </p>
          </div>
        </section>

        <section aria-labelledby="ads-heading" id="advertising" className="mt-10">
          <h2 id="ads-heading" className="font-serif text-2xl font-bold tracking-tight text-ink">
            If this site serves advertising
          </h2>
          <div className="mt-4 space-y-4 font-sans text-base leading-relaxed text-ink-secondary">
            <p>
              No advertising is served today. If that ever changes, this section is the disclosure that
              comes with it: it is written now, it is updated in the same commit that first serves an
              ad, and the date at the top of this page moves with it.
            </p>
            <p>
              <strong className="font-semibold text-ink">Cookies and web beacons.</strong> Google and its
              advertising partners use cookies and web beacons — including the DoubleClick cookie — to
              serve and measure ads, and they may read those cookies on later visits. Google&apos;s use of
              the data collected on this site is governed by its own policies rather than by this page.
            </p>
            <p>
              <strong className="font-semibold text-ink">IP addresses.</strong> Ad partners may process
              your IP address for ad delivery, frequency capping, measurement, and fraud prevention. This
              site passes no personally identifiable information to Google in ad requests and builds no
              audience lists from your activity.
            </p>
            <p>
              <strong className="font-semibold text-ink">Consent for EEA and UK visitors.</strong> Where
              the law requires it, a Google-certified consent platform runs before any ad script loads,
              and this page links to it before ads are enabled for that traffic.
            </p>
            <p>
              <strong className="font-semibold text-ink">Opt out.</strong> Personalized advertising can be
              limited through Google&apos;s 
              <a href="https://adssettings.google.com" target="_blank" rel="noreferrer noopener" className="text-brand-text underline underline-offset-4 hover:text-brand-pressed">
                Ads Settings
              </a>
              , the opt-out pages at 
              <a href="https://www.aboutads.info/choices/" target="_blank" rel="noreferrer noopener" className="text-brand-text underline underline-offset-4 hover:text-brand-pressed">
                aboutads.info
              </a> 
              and 
              <a href="https://www.youronlinechoices.eu/" target="_blank" rel="noreferrer noopener" className="text-brand-text underline underline-offset-4 hover:text-brand-pressed">
                youronlinechoices.eu
              </a>
              , and your browser&apos;s own cookie controls. Blocking scripts entirely still leaves every
              article readable — advertising would be an addition, never a gate.
            </p>
            <p>
              An <code className="font-mono text-sm text-ink">ads.txt</code> file listing Google as an
              authorized seller is published with the first ad account, before any ad is served.
            </p>
          </div>
        </section>

        <section aria-labelledby="choices-heading" className="mt-10">
          <h2 id="choices-heading" className="font-serif text-2xl font-bold tracking-tight text-ink">
            Your choices
          </h2>
          <p className="mt-4 font-sans text-base leading-relaxed text-ink-secondary">
            Clearing site data resets the theme preference and removes any session tokens left by older versions. Current assistant conversations are memory-only. You can use{' '}
            <Link href="/search" className="text-brand-text underline underline-offset-4 hover:text-brand-pressed">Search</Link>{' '}
            instead of the assistant. Blocking scripts still leaves published articles readable.
          </p>
        </section>

        <section aria-labelledby="questions-heading" className="mt-10 border-t border-line pt-8">
          <h2 id="questions-heading" className="font-serif text-2xl font-bold tracking-tight text-ink">
            Questions or corrections
          </h2>
          <p className="mt-4 font-sans text-base leading-relaxed text-ink-secondary">
            Write to {AUTHOR.name} through the channels on the{' '}
            <Link href="/contact" className="text-brand-text underline underline-offset-4 hover:text-brand-pressed">
              contact page
            </Link>
            . If a future change to the site affects this policy, this page is updated in the same commit and
            the date above moves with it. Security reports belong in the private advisory form listed in{' '}
            <a
              href="/.well-known/security.txt"
              className="text-brand-text underline underline-offset-4 hover:text-brand-pressed"
            >
              security.txt
            </a>
            , not in a public thread ({' '}
            <a
              href={CONTACT.advisories}
              target="_blank"
              rel="noreferrer noopener"
              className="text-brand-text underline underline-offset-4 hover:text-brand-pressed"
            >
              opens in a new tab
            </a>
            ).
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
