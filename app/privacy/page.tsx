import type { Metadata } from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/layout/SiteHeader';
import SiteFooter from '@/components/layout/SiteFooter';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import { ADSENSE_CLIENT_ID } from '@/lib/adsense';
import { pageMetadata } from '@/lib/seo';
import { jsonLdScript, webPageJsonLd, type Crumb } from '@/lib/seo/jsonld';
import { AUTHOR, CONTACT, SITE } from '@/lib/site';

const crumbs: Crumb[] = [
  { name: 'Home', href: '/' },
  { name: 'Privacy' },
];

const description =
  'What ResearchWithMe stores and what it does not: no accounts, no analytics, memory-only archive chat, one local theme preference, Google AdSense advertising disclosures and opt-outs, and the hosting that keeps it online.';

export const metadata: Metadata = pageMetadata({
  title: 'Privacy',
  description,
  path: '/privacy',
});

const updated = '2026-12-08';

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(webPageJsonLd({ name: 'Privacy', description, path: '/privacy', crumbs })),
        }}
      />
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 pb-8 pt-8 sm:px-6 sm:pt-10 lg:px-8">
        <Breadcrumbs crumbs={crumbs} className="mb-6" />
        <header className="border-b border-line pb-8">
          <p className="font-mono text-[0.6875rem] uppercase tracking-wider text-ink-secondary">Privacy</p>
          <h1 className="mt-3 font-serif text-[clamp(2.25rem,5vw,3.5rem)] font-bold leading-[1.05] tracking-[-0.03em] text-ink text-balance">
            What this site stores, and what advertising sets.
          </h1>
          <p className="mt-5 max-w-2xl font-sans text-lg leading-relaxed text-ink-secondary">
            {SITE.name} is a static blog. There is no account system, no comment section, no newsletter, and
            no first-party analytics script. Public editorial pages integrate Google AdSense, while the
            archive assistant stays isolated without third-party scripts. This page lists every piece of
            storage, network processing, and opt-out control in plain language.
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
              The archive assistant keeps conversations in memory in the current tab. It does not create an
              anonymous identity, sync threads, or store session tokens. An older version described optional
              cloud sync; this build does not enable it.
            </p>
            <p>
              First-party pages set no application cookies or session identifiers of their own. On public
              content pages where Google AdSense loads, Google and its advertising partners may set or read
              cookies and local storage for ad delivery, measurement, fraud prevention, and consent choices —
              the{' '}
              <a href="#ads-heading" className="text-brand-text underline underline-offset-4 hover:text-brand-pressed">
                Google AdSense and advertising section
              </a>{' '}
              below lists each disclosure and its opt-out links.
            </p>
          </div>
        </section>

        <section aria-labelledby="collect-heading" className="mt-10">
          <h2 id="collect-heading" className="font-serif text-2xl font-bold tracking-tight text-ink">
            What is not collected by this application
          </h2>
          <ul className="mt-4 space-y-3 font-sans text-base leading-relaxed text-ink-secondary">
            <li>
              <strong className="font-semibold text-ink">No first-party analytics.</strong> There is no
              page-view counter, heat map, or session recording script.
            </li>
            <li>
              <strong className="font-semibold text-ink">No accounts or profiles.</strong> You cannot sign in,
              because there is nothing to sign in to, and this site builds no first-party audience lists.
            </li>
            <li>
              <strong className="font-semibold text-ink">No ads inside the archive assistant or search.</strong>{' '}
              The <Link href="/assistant" className="text-brand-text underline underline-offset-4 hover:text-brand-pressed">assistant</Link>{' '}
              and <Link href="/search" className="text-brand-text underline underline-offset-4 hover:text-brand-pressed">search</Link>{' '}
              routes exclude the AdSense script; see the{' '}
              <a href="#ads-heading" className="text-brand-text underline underline-offset-4 hover:text-brand-pressed">
                advertising section
              </a>{' '}
              for where Google AdSense runs and how to opt out.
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
              builds every answer on your device from the build-time search index. Answers quote published essays rather than being generated by a language model. Questions and conversations are not uploaded, and Google AdSense is not loaded on that route. The conversation ends when you close or reload the tab.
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
            Google AdSense and advertising
          </h2>
          <div className="mt-4 space-y-4 font-sans text-base leading-relaxed text-ink-secondary">
            <p>
              Public editorial pages on {SITE.name} integrate Google AdSense (publisher account{' '}
              <code className="font-mono text-sm text-ink">{ADSENSE_CLIENT_ID}</code>) to display advertising.
              Interactive utility routes such as{' '}
              <Link href="/assistant" className="text-brand-text underline underline-offset-4 hover:text-brand-pressed">
                /assistant
              </Link>{' '}
              and{' '}
              <Link href="/search" className="text-brand-text underline underline-offset-4 hover:text-brand-pressed">
                /search
              </Link>{' '}
              do not load the AdSense script.
            </p>
            <p>
              <strong className="font-semibold text-ink">Cookies and web beacons.</strong> Third-party
              vendors, including Google, use cookies, web beacons, and similar identifiers — including the
              DoubleClick / Google advertising cookies — to serve ads based on your prior visits to this
              website or other websites on the internet, to cap ad frequency, and to measure ad performance.
              Google&apos;s use of advertising cookies enables it and its partners to serve ads to visitors
              based on their visit to {SITE.name} and/or other sites on the internet. Details on how Google
              uses information from sites or apps that use its services are published at{' '}
              <a
                href="https://policies.google.com/technologies/partner-sites"
                target="_blank"
                rel="noreferrer noopener"
                className="text-brand-text underline underline-offset-4 hover:text-brand-pressed"
              >
                policies.google.com/technologies/partner-sites
              </a>
              .
            </p>
            <p>
              <strong className="font-semibold text-ink">IP addresses and request metadata.</strong> When an
              ad script or creative loads, Google and participating ad partners receive standard HTTP request
              data including your IP address and user agent for ad delivery, frequency capping, aggregated
              reporting, and fraud or abuse prevention. This site passes no personally identifiable
              information (such as names or email addresses) to Google in ad requests and builds no custom
              retargeting lists.
            </p>
            <p>
              <strong className="font-semibold text-ink">Consent for EEA, UK, and Switzerland visitors.</strong>{' '}
              Where required by the EU User Consent Policy and local data-protection law, consent choices for
              EEA, UK, and Swiss visitors are collected through Google&apos;s certified Privacy &amp;
              Messaging consent flow before personalized advertising cookies are used.
            </p>
            <p>
              <strong className="font-semibold text-ink">Opt out.</strong> You may opt out of personalized
              advertising by visiting Google&apos;s{' '}
              <a
                href="https://adssettings.google.com"
                target="_blank"
                rel="noreferrer noopener"
                className="text-brand-text underline underline-offset-4 hover:text-brand-pressed"
              >
                Ads Settings
              </a>
              , and you can opt out of third-party vendor cookies used for personalized advertising via{' '}
              <a
                href="https://www.aboutads.info/choices/"
                target="_blank"
                rel="noreferrer noopener"
                className="text-brand-text underline underline-offset-4 hover:text-brand-pressed"
              >
                aboutads.info/choices
              </a>{' '}
              or{' '}
              <a
                href="https://www.youronlinechoices.eu/"
                target="_blank"
                rel="noreferrer noopener"
                className="text-brand-text underline underline-offset-4 hover:text-brand-pressed"
              >
                youronlinechoices.eu
              </a>
              , as well as through your browser&apos;s cookie and script controls. Blocking scripts entirely
              still leaves every published essay readable — advertising is an addition, never a gate.
            </p>
            <p>
              Authorized digital seller inventory is declared publicly at{' '}
              <a
                href="/ads.txt"
                className="font-mono text-sm text-brand-text underline underline-offset-4 hover:text-brand-pressed"
              >
                /ads.txt
              </a>
              .
            </p>
          </div>
        </section>

        <section aria-labelledby="choices-heading" className="mt-10">
          <h2 id="choices-heading" className="font-serif text-2xl font-bold tracking-tight text-ink">
            Your choices
          </h2>
          <p className="mt-4 font-sans text-base leading-relaxed text-ink-secondary">
            Clearing site data resets the theme preference and removes any cookies or storage set during your
            visit. Current assistant conversations are memory-only. You can use{' '}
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
