import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { PostMeta, TagSummary } from '@/lib/content/types';
import { formatDateShort, readingTimeLabel } from '@/lib/content/format';
import { tagToSlug } from '@/lib/content/slug';
import { coverMedia } from '@/src/generated/media';
import PostCover from '@/components/post/PostCover';

/** Homepage bento: the writing.lead slot spans 8 of 12 desktop columns. */
export const HOME_LEAD_SIZES = '(min-width: 1280px) 800px, (min-width: 1024px) 630px, (min-width: 768px) 720px, calc(100vw - 32px)';
/** Homepage bento: the equal tiles span 4 of 12 desktop columns. */
export const HOME_BENTO_SIZES = '(min-width: 1280px) 384px, (min-width: 1024px) 299px, (min-width: 768px) 348px, calc(100vw - 32px)';

/** Media is decorative here: the linked title supplies the card's meaning. */
function CardMedia({ post, priority = false, sizes }: { post?: PostMeta; priority?: boolean; sizes: string }) {
  return <div className="r-editorial-media" aria-hidden="true">
    {post ? <PostCover post={post} priority={priority} sizes={sizes} /> :
      <picture><source srcSet={coverMedia.fallback.avif} type="image/avif" /><img src={coverMedia.fallback.webp} alt="" width={coverMedia.width} height={coverMedia.height} loading="lazy" /></picture>}
  </div>;
}

export function EditorialCard({ post, variant = 'standard', label, showTags = false, priority = false, sizes, titleAs = 'h3' }: {
  post: PostMeta; variant?: 'standard' | 'compact' | 'wide'; label?: string; showTags?: boolean; priority?: boolean; sizes?: string;
  /** Heading level for the linked title; callers with a nearer h2 section use h3 to keep the outline sequential. */
  titleAs?: 'h2' | 'h3';
}) {
  const imageSizes = sizes ?? (variant === 'wide'
    ? '(min-width: 1152px) 1088px, (min-width: 1024px) calc(100vw - 64px), calc(100vw - 40px)'
    : '(min-width: 1280px) 360px, (min-width: 1024px) 50vw, (min-width: 576px) 50vw, calc(100vw - 40px)');
  const Title = titleAs;
  return <article className={`r-card-${variant === 'compact' ? 'compact' : 'editorial'} r-editorial ${variant === 'wide' ? 'r-editorial-wide' : variant === 'compact' ? 'r-editorial-compact' : ''}`}>
    <CardMedia post={post} priority={priority} sizes={imageSizes} />
    <div className="r-editorial-content">
      <p className="r-editorial-meta">{label && <>{label} · </>}<time dateTime={post.date}>{formatDateShort(post.date)}</time> · {readingTimeLabel(post.readingTimeMinutes)}</p>
      <Title className="r-editorial-title"><Link href={post.href} prefetch={false}>{post.title}</Link></Title>
      {showTags && post.tags.length > 0 && <ul className="r-editorial-tags" aria-label="Topics">{post.tags.slice(0, 3).map(tag => <li key={tag}><Link href={`/tags/${tagToSlug(tag)}`} prefetch={false}>#{tag}</Link></li>)}</ul>}
      <Link href={post.href} prefetch={false} aria-label={`Read article: ${post.title}`} className="r-editorial-action">Read article <ArrowRight className="r-icon" aria-hidden="true" /></Link>
    </div>
  </article>;
}

export function TopicCard({ topic, post, compact = false }: { topic: TagSummary; post?: PostMeta; compact?: boolean }) {
  return <Link href={`/tags/${topic.slug}`} prefetch={false} className={`r-card-${compact ? 'compact' : 'editorial'} r-editorial r-editorial-topic ${compact ? 'r-editorial-topic-compact' : ''}`}>
    <CardMedia post={post} sizes={compact
      ? '(min-width: 1152px) 108px, (min-width: 1024px) 10vw, (min-width: 576px) 15vw, 30vw'
      : '(min-width: 1280px) 380px, (min-width: 768px) 50vw, calc(100vw - 32px)'} />
    <div className="r-editorial-content">
      {compact ? <h2 className="r-editorial-title">{topic.tag}</h2> : <h3 className="r-editorial-title">{topic.tag}</h3>}
      <p className="r-editorial-meta">{topic.count} {topic.count === 1 ? 'essay' : 'essays'} in the archive</p>
      <span className={compact ? "r-editorial-topic-compact-action" : "r-editorial-action"}>Explore topic <ArrowRight className="r-icon" aria-hidden="true" /></span>
    </div>
  </Link>;
}
