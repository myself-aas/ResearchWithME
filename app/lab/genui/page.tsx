import type { Metadata } from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/layout/SiteHeader';
import SiteFooter from '@/components/layout/SiteFooter';
import { CatalogPreview } from '@/components/assistant/CatalogPreview';
import { jsonLdScript, webPageJsonLd, type Crumb } from '@/lib/seo/jsonld';
import { pageMetadata } from '@/lib/seo';

const crumbs: Crumb[] = [
  { name: 'Home', href: '/' },
  { name: 'Lab', href: '/lab' },
  { name: 'Research UI catalog' },
];

export const metadata: Metadata = {
  ...pageMetadata({ title: 'Research UI catalog', description: 'Illustrative fixtures for the nine allowlisted research response components. Not research results.', path: '/lab/genui' }),
  robots: { index: false, follow: true },
};
export default function ResearchCatalogPage() {
  return <div className="reme-page"><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(webPageJsonLd({ name: 'Research UI catalog', description: 'Illustrative layout fixtures, not research results.', path: '/lab/genui', crumbs })) }} /><SiteHeader /><main id="main-content" tabIndex={-1} className="r-grid r-section"><header className="r-slot r-slot-section-head r-flow"><nav aria-label="Breadcrumb"><p className="r-meta r-muted"><Link href="/" prefetch={false} className="r-row-link">Home</Link> / <Link href="/lab" prefetch={false} className="r-row-link">Lab</Link> / <span aria-current="page">Research UI catalog</span></p></nav><h1 className="r-h1">Research UI catalog</h1><p className="r-body">Nine host-validated components for the archive assistant. These are illustrative layout fixtures, not research findings. The model cannot supply HTML, CSS, event handlers, or new components.</p><Link href="/lab" prefetch={false} className="r-row-link">Back to the figure lab</Link></header><div className="r-slot r-slot-workspace-thread"><CatalogPreview /></div></main><SiteFooter /></div>;
}
