import type { Metadata } from 'next';
import { AUTHOR, SITE } from './site';
import type { PostMeta } from './content/types';

export const SITE_URL = SITE.url;
export const SITE_DESCRIPTION = SITE.description;

export function absoluteUrl(path = '/'): string {
  return new URL(path.startsWith('/') ? path : `/${path}`, SITE_URL).toString();
}

/** The authoritative URL may be an earlier publication outside this site. */
export function postCanonicalUrl(post: Pick<PostMeta, 'href' | 'canonical'>): string {
  return post.canonical ?? absoluteUrl(post.href);
}

export function pageMetadata({
  title,
  description,
  path,
  type = 'website',
  imagePath,
  publishedTime,
  modifiedTime,
  tags,
  noIndex = false,
  markdownPath,
  canonical,
}: {
  title: string;
  description: string;
  path: string;
  type?: 'website' | 'article';
  imagePath?: string;
  publishedTime?: string;
  modifiedTime?: string;
  tags?: string[];
  noIndex?: boolean;
  /** Same content, machine-readable representation. Emits `<link rel="alternate">`. */
  markdownPath?: string;
  canonical?: string;
}): Metadata {
  const url = absoluteUrl(path);
  // Every page ships a 1200×630 share card. Posts override with their own
  // generated card; everything else falls back to the site card.
  const images = [
    {
      url: imagePath
        ? imagePath.startsWith('http')
          ? imagePath
          : absoluteUrl(imagePath)
        : absoluteUrl('/opengraph-image'),
      width: 1200,
      height: 630,
      alt: title,
    },
  ];

  // Keep the rendered title inside a search-result line. The template is
  // dropped when it would push the title past ~60 characters, or when the
  // title already names the site ("… ResearchWithMe | ResearchWithMe").
  const titleBudget = 60 - SITE.name.length - 3;
  const resolvedTitle =
    title.includes(SITE.name) || title.length > titleBudget ? { absolute: title } : title;

  return {
    title: resolvedTitle,
    description,
    alternates: {
      canonical: canonical ?? path,
      types: {
        'application/rss+xml': SITE.feedPath,
        'application/feed+json': '/feed.json',
        ...(markdownPath ? { 'text/markdown': markdownPath } : {}),
      },
    },
    openGraph: {
      title,
      description,
      url,
      siteName: SITE.name,
      type,
      locale: SITE.locale,
      images,
      ...(publishedTime ? { publishedTime } : {}),
      ...(modifiedTime ? { modifiedTime } : {}),
      ...(tags ? { tags } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: images.map((image) => image.url),
    },
    authors: [{ name: AUTHOR.name, url: absoluteUrl('/about') }],
    ...(noIndex
      ? { robots: { index: false, follow: true, 'max-image-preview': 'large' as const } }
      : {}),
  };
}
