import Link from 'next/link';
import Image from 'next/image';
import BrandLogo from '@/components/BrandLogo';
import { socialIconFor } from '@/components/layout/SocialIcons';
import { AUTHOR, FOOTER_SECTIONS, SITE } from '@/lib/site';

const elsewhere = AUTHOR.links.filter((link) => link.href.startsWith('http'));

export default function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-16 border-t border-line bg-surface">
      <div className="mx-auto grid w-full max-w-7xl grid-cols-2 gap-8 px-4 py-10 sm:gap-10 sm:py-12 md:px-6 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:px-8">
        <div className="col-span-2 lg:col-span-1">
          <Link
            href="/"
            aria-label={`${SITE.name} — home`}
            className="inline-flex min-h-11 items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <BrandLogo size="md" />
          </Link>
          <p className="mt-3 max-w-sm font-sans text-sm leading-relaxed text-ink-secondary">
            {SITE.description}
          </p>
          <p className="mt-4 flex items-center gap-2 font-mono text-xs text-ink-secondary">
            <Image
              src={AUTHOR.avatar}
              alt=""
              width={20}
              height={20}
              className="h-5 w-5 rounded-full border border-line object-cover"
            />
            Written by {AUTHOR.name}
          </p>
        </div>

        {FOOTER_SECTIONS.map((section) => (
          <nav key={section.id} aria-labelledby={section.id}>
            <h2 id={section.id} className="font-mono text-[0.6875rem] font-semibold uppercase tracking-wider text-ink">
              {section.title}
            </h2>
            <ul className="mt-3 space-y-1">
              {section.items.map((item) => {
                const isMachineFile = item.href.endsWith('.xml') || item.href.endsWith('.txt');
                const linkClass =
                  'inline-flex min-h-11 items-center font-sans text-sm text-ink-secondary underline-offset-4 transition-colors duration-200 ease-standard hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none';
                return (
                  <li key={item.href}>
                    {isMachineFile ? (
                      <a href={item.href} className={linkClass}>
                        {item.label}
                      </a>
                    ) : (
                      <Link href={item.href} prefetch={false} className={linkClass}>
                        {item.label}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
        ))}

        <nav aria-labelledby="footer-elsewhere" className="col-span-2 sm:col-span-1">
          <h2 id="footer-elsewhere" className="font-mono text-[0.6875rem] font-semibold uppercase tracking-wider text-ink">
            Elsewhere
          </h2>
          <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 sm:block sm:space-y-1">
            {elsewhere.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex min-h-11 items-center gap-2 font-sans text-sm text-ink-secondary underline-offset-4 transition-colors duration-200 ease-standard hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none"
                >
                  {socialIconFor(link.label, link.href)}
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-line">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-2 px-4 py-5 font-mono text-xs text-ink-secondary sm:flex-row sm:items-center sm:justify-between md:px-6 lg:px-8">
          <p>
            © {year} {AUTHOR.name}. Essays are licensed{' '}
            <a
              href={SITE.licenseUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="underline underline-offset-4 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {SITE.license}
            </a>
            .
          </p>
          <p>Written in MDX · Built with Next.js</p>
        </div>
      </div>
    </footer>
  );
}
