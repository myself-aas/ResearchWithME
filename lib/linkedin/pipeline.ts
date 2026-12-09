/**
 * Git-native MDX -> LinkedIn Company Page distribution pipeline.
 *
 * Pure, deterministic, side-effect-free transformation of published MDX essays
 * (`content/posts/*.mdx`) into LinkedIn Company Page (`urn:li:organization:144133153`)
 * post packages, first-comment canonical links, visual media pairings, and
 * LinkedIn Marketing API (`/rest/posts`) request payloads.
 *
 * Synthesizes rules from the installed LinkedIn skill suite:
 *   - `linkedin-company-pages` (HUMAN framework: credibility hub, visual/media
 *     pairing, links in first comment, advocacy prompt, honest metrics)
 *   - `linkedin-post-writer` (<=140-char mobile / <=210-char desktop hook,
 *     dwell-time formatting, genuine discussion question, no broetry/bait)
 *   - `linkedin-posts` (<=3,000-char ceiling, 1,300-1,600 optimal range, 3-5
 *     end-of-post hashtags, OG/image specs, entity consistency)
 *   - `linkedin-ghostwriting` & `linkedin-writer` (concrete mechanism/takeaways,
 *     no passive filler, peer-to-peer technical register)
 *   - `linkedin-automation` (structured content pipeline + API payload shape)
 *
 * Strictly offline and build-time: never imported by site routes or components,
 * so zero bytes enter the Next.js / Cloudflare Worker client or server bundle.
 */

import { AUTHOR, SITE } from '@/lib/site';
import type { Post } from '@/lib/content/types';

export const LINKEDIN_COMPANY_ID = '144133153';
export const LINKEDIN_COMPANY_URN = `urn:li:organization:${LINKEDIN_COMPANY_ID}` as const;
export const LINKEDIN_COMPANY_URL = `https://www.linkedin.com/company/${LINKEDIN_COMPANY_ID}/` as const;
export const LINKEDIN_API_BASE = 'https://api.linkedin.com/rest' as const;
export const LINKEDIN_API_VERSION = '202604' as const;

export const LINKEDIN_LIMITS = {
  /** Hard LinkedIn post commentary ceiling. */
  maxCommentaryChars: 3000,
  /** Mobile "…see more" fold target (~140 chars) and desktop fold (~210 chars). */
  mobileHookTargetChars: 140,
  maxHookChars: 210,
  /** Hashtag count range recommended across all installed LinkedIn skills. */
  minHashtags: 3,
  maxHashtags: 5,
} as const;

type LinkedInMediaKind = 'native-video' | 'cover-image' | 'opengraph-card';

export interface LinkedInMediaSpec {
  kind: LinkedInMediaKind;
  /** Workspace-relative or canonical asset path, e.g. `/videos/slug.mp4` or `/images/covers/slug.webp`. */
  assetPath: string;
  /** Canonical public URL for verification/reference. */
  publicUrl: string;
  /** Cover/poster image path when `kind === 'native-video'`, or image path otherwise. */
  posterUrl?: string;
  altText: string;
  recommendedDimensions: string;
}

interface LinkedInRestPostPayload {
  author: string;
  commentary: string;
  visibility: 'PUBLIC';
  distribution: {
    feedDistribution: 'MAIN_FEED';
    targetEntities: never[];
    thirdPartyDistributionChannels: never[];
  };
  lifecycleState: 'PUBLISHED';
  /** Article post content — binds the blog URL + thumbnail as a rich card. */
  content?: {
    article?: {
      source: string;
      thumbnail?: string;
      title: string;
      description: string;
    };
    media?: {
      title: string;
      id: string;
    };
  };
}

interface LinkedInRestCommentPayload {
  actor: string;
  object: string;
  message: {
    text: string;
  };
}

export interface LinkedInCompanyPostEntry {
  slug: string;
  title: string;
  date: string;
  updated?: string;
  canonicalUrl: string;
  utmUrl: string;
  markdownAlternateUrl: string;
  wordCount: number;
  readingTimeMinutes: number;
  tags: string[];
  hookLine: string;
  hookLength: number;
  bodyText: string;
  charCount: number;
  hashtags: string[];
  discussionQuestion: string;
  firstCommentText?: string;
  advocacyNote: string;
  media: LinkedInMediaSpec;
  restPostPayload: LinkedInRestPostPayload;
  restFirstCommentTemplate?: LinkedInRestCommentPayload;
}

interface LinkedInCompanyPack {
  schemaVersion: 1;
  company: {
    name: string;
    organizationId: string;
    organizationUrn: string;
    pageUrl: string;
    siteUrl: string;
    authorName: string;
    authorLinkedInUrl: string;
    license: string;
  };
  cadence: {
    postsPerWeek: number;
    preferredDays: readonly ['Tuesday', 'Wednesday', 'Thursday'];
    preferredWindowsUtc: readonly ['08:00', '13:30'];
    linkPlacement: 'first-comment' | 'post-body';
  };
  totalPosts: number;
  entries: LinkedInCompanyPostEntry[];
}

const BANNED_CRINGE_PATTERNS: ReadonlyArray<{ pattern: RegExp; label: string }> = [
  { pattern: /\bI['’]?m thrilled to announce\b/i, label: 'thrilled-to-announce' },
  { pattern: /\bexcited to announce\b/i, label: 'excited-to-announce' },
  { pattern: /\bAgree\?\s*(?:👇|$)/im, label: 'agree-bait' },
  { pattern: /\bThoughts\?\s*(?:👇|$)/im, label: 'thoughts-bait' },
  { pattern: /\bComment\s+["']?[A-Z0-9_-]{2,}["']?\s+below\b/i, label: 'comment-keyword-bait' },
  { pattern: /\bRepost if this resonated\b/i, label: 'repost-bait' },
  { pattern: /\bLike if you agree\b/i, label: 'like-bait' },
];

const TAG_HASHTAG_OVERRIDES: Readonly<Record<string, string>> = {
  'apache-airflow': 'ApacheAirflow',
  'apache-superset': 'ApacheSuperset',
  attention: 'AttentionMechanism',
  architecture: 'SoftwareArchitecture',
  benchmarks: 'Benchmarking',
  'code-review': 'CodeReview',
  'computer-vision': 'ComputerVision',
  'earth-observation': 'EarthObservation',
  'edge-ai': 'EdgeAI',
  evidence: 'EvidenceBased',
  'foundation-models': 'FoundationModels',
  'geospatial-ai': 'GeospatialAI',
  'gta6-kytyps5': 'OpenSourceVerification',
  mdx: 'MDX',
  'mechanical-harvesting': 'AgriEngineering',
  meta: 'TechnicalWriting',
  methodology: 'ResearchMethodology',
  n8n: 'WorkflowAutomation',
  'nats-server': 'NATSJetStream',
  'open-source': 'OpenSource',
  'owasp-wstg': 'AppSec',
  perspective: 'DataVisualization',
  plane: 'ProjectManagement',
  polars: 'Polars',
  posthog: 'ProductAnalytics',
  'precision-agriculture': 'PrecisionAgriculture',
  'precision-livestock': 'PrecisionLivestock',
  'remote-sensing': 'RemoteSensing',
  'repository-teardown': 'RepoTeardown',
  reproducibility: 'Reproducibility',
  'reproducible-research': 'ReproducibleResearch',
  'research-practice': 'ResearchPractice',
  rustdesk: 'SelfHosted',
  'site-news': 'OpenScience',
  'source-review': 'SourceReview',
  statistics: 'Statistics',
  'structural-dynamics': 'StructuralDynamics',
  svelte: 'Svelte',
  terratorch: 'TerraTorch',
  'time-series': 'TimeSeries',
  tools: 'ResearchTools',
  'vision-transformer': 'VisionTransformer',
  viticulture: 'Viticulture',
  walnut: 'AgriculturalSystems',
  writing: 'PublicReading',
};

/** Clean inline Markdown/JSX syntax from an extracted MDX sentence or bullet. */
function cleanInlineMarkdown(raw: string): string {
  return raw
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    // Strip numeric bracket citations like `[1](https://...)` completely.
    .replace(/\s*\[\d+\]\([^)]*\)/g, '')
    // Unwrap descriptive links `[anchor](url)` -> `anchor`.
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Extract the 40–60 word opening answer paragraph from an MDX body. */
function extractAnswerParagraph(body: string): string {
  const blocks = body
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/<Video[\s\S]*?\/>/g, '')
    .replace(/<Callout[\s\S]*?<\/Callout>/g, '')
    .replace(/<KeyTakeaways>[\s\S]*?<\/KeyTakeaways>/g, '')
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);

  for (const block of blocks) {
    if (
      block.startsWith('#') ||
      block.startsWith('<') ||
      block.startsWith('|') ||
      block.startsWith('>') ||
      block.startsWith('- ') ||
      block.startsWith('* ') ||
      /^\d+\.\s/.test(block) ||
      block.startsWith('```') ||
      block.startsWith('---') ||
      block.startsWith('**Inspected:**') ||
      block.startsWith('Disclosure:')
    ) {
      continue;
    }
    const cleaned = cleanInlineMarkdown(block);
    if (cleaned.length >= 40) return cleaned;
  }

  return cleanInlineMarkdown(blocks[0] ?? '');
}

/** Extract up to `limit` substantive bullets from `<KeyTakeaways>`, `## Key findings`, or body lists. */
function extractTakeawayBullets(body: string, limit = 3): string[] {
  const ktMatch = /<KeyTakeaways>([\s\S]*?)<\/KeyTakeaways>/.exec(body);
  if (ktMatch) {
    const items = extractBulletsFromBlock(ktMatch[1], limit);
    if (items.length > 0) return items;
  }

  const kfMatch = /##\s+(?:Key findings|The list so far|Three signals I read next|What changed|What to do instead)\s*\n+([\s\S]*?)(?=\n##\s|$)/.exec(
    body,
  );
  if (kfMatch) {
    const items = extractBulletsFromBlock(kfMatch[1], limit);
    if (items.length > 0) return items;
  }

  // Fallback: collect top-level list items outside code blocks.
  const stripped = body.replace(/```[\s\S]*?```/g, '');
  return extractBulletsFromBlock(stripped, limit);
}

function extractBulletsFromBlock(block: string, limit: number): string[] {
  const results: string[] = [];
  for (const line of block.split('\n')) {
    const match = /^\s*(?:[-*]|\d+\.)\s+(.+)$/.exec(line);
    if (!match) continue;
    // Skip checklist items with `[ ]`.
    if (match[1].startsWith('[ ]') || match[1].startsWith('[x]')) continue;
    const cleaned = truncateCleanly(cleanInlineMarkdown(match[1]), 220);
    if (cleaned.length >= 20) {
      results.push(cleaned);
      if (results.length >= limit) break;
    }
  }
  return results;
}

/** Truncate cleanly on a word/sentence boundary within `maxChars`. */
function truncateCleanly(text: string, maxChars: number): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxChars) return normalized;

  const slice = normalized.slice(0, maxChars - 1);
  const sentenceEnd = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('? '), slice.lastIndexOf('! '));
  if (sentenceEnd >= Math.floor(maxChars * 0.6)) {
    return slice.slice(0, sentenceEnd + 1).trim();
  }

  const lastSpace = slice.lastIndexOf(' ');
  if (lastSpace >= Math.floor(maxChars * 0.5)) {
    return `${slice.slice(0, lastSpace).replace(/[,:;—-]+$/, '').trim()}…`;
  }
  return `${slice.trim()}…`;
}

/**
 * Build the opening hook line so it lands cleanly before LinkedIn's "…see more"
 * cutoff (<= 200 chars, targeting ~140 chars when a crisp first sentence exists).
 */
function buildHookLine(post: Post, answerParagraph: string): string {
  const firstSentenceMatch = /^(.+?[.?!])(?:\s|$)/.exec(answerParagraph);
  const firstSentence = firstSentenceMatch ? firstSentenceMatch[1].trim() : '';

  if (firstSentence.length >= 45 && firstSentence.length <= 195) {
    return firstSentence;
  }

  if (post.title.length <= 140) {
    return post.title.endsWith('?') || post.title.endsWith('.') ? post.title : `${post.title}.`;
  }

  return truncateCleanly(firstSentence || post.title, 195);
}

/** Pick a genuine, domain-specific discussion question from FAQ or headings (never "Agree?"). */
function selectDiscussionQuestion(post: Post): string {
  const genericFaqPatterns = [
    /^What did this source review actually measure\?$/i,
    /^What kind of evidence does this article provide\?$/i,
    /^What should I verify before adopting this approach\?$/i,
    /^What should be recorded before applying this method\?$/i,
    /^Where did the old posts go\?$/i,
    /^How do I follow new essays\?$/i,
    /^Can I quote or republish an essay\?$/i,
  ];

  for (const item of post.faq) {
    const q = cleanInlineMarkdown(item.question);
    if (!genericFaqPatterns.some((re) => re.test(q)) && q.endsWith('?') && q.length <= 160) {
      return q;
    }
  }

  // Check question-shaped H2 headings in the body.
  for (const match of post.body.matchAll(/^##\s+([^\n]+\?)\s*$/gm)) {
    const heading = cleanInlineMarkdown(match[1]);
    if (heading.length >= 18 && heading.length <= 140) {
      return heading;
    }
  }

  if (post.tags.includes('repository-teardown')) {
    return `When your team evaluates a repository like this, which boundary do you verify first in source before running a proof of concept?`;
  }

  return `When you review a technical claim like this, which assumption or boundary do you check first?`;
}

/** Generate 3–5 relevant PascalCase hashtags at the end of the post. */
function buildHashtags(tags: readonly string[]): string[] {
  const ordered: string[] = [];
  const seen = new Set<string>();

  const pushTag = (raw: string) => {
    const clean = raw.replace(/^#/, '').replace(/[^a-zA-Z0-9]/g, '');
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    ordered.push(`#${clean}`);
  };

  for (const tag of tags) {
    const mapped =
      TAG_HASHTAG_OVERRIDES[tag] ??
      tag
        .split('-')
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join('');
    pushTag(mapped);
    if (ordered.length >= 4) break;
  }

  for (const fallback of ['ResearchWithMe', 'OpenScience', 'ReproducibleResearch']) {
    if (ordered.length >= LINKEDIN_LIMITS.maxHashtags) break;
    pushTag(fallback);
  }

  return ordered.slice(0, LINKEDIN_LIMITS.maxHashtags);
}

/** Resolve the best native visual asset for the company page post (`never text-only` per HUMAN). */
function resolveMediaSpec(post: Post, siteUrl = SITE.url): LinkedInMediaSpec {
  const videoMatch = /<Video[\s\S]*?\bsrc=["']([^"']+)["']/.exec(post.body);
  if (videoMatch?.[1]) {
    const videoPath = videoMatch[1];
    const posterPath = post.cover ?? `${post.href}/opengraph-image`;
    return {
      kind: 'native-video',
      assetPath: `public${videoPath}`,
      publicUrl: `${siteUrl}${videoPath}`,
      posterUrl: `${siteUrl}${posterPath}`,
      altText: post.coverAlt ?? `32-second 3D explainer video for ${post.title}`,
      recommendedDimensions: '1920x1080 (30fps silent MP4 explainer short)',
    };
  }

  if (post.cover) {
    return {
      kind: 'cover-image',
      assetPath: `public${post.cover}`,
      publicUrl: `${siteUrl}${post.cover}`,
      altText: post.coverAlt ?? post.title,
      recommendedDimensions: '1200x675 (editorial 3D studio render)',
    };
  }

  const ogPath = `${post.href}/opengraph-image`;
  return {
    kind: 'opengraph-card',
    assetPath: ogPath,
    publicUrl: `${siteUrl}${ogPath}`,
    altText: `${post.title} — ${SITE.name} Open Graph card`,
    recommendedDimensions: '1200x630 (generated Open Graph card)',
  };
}

/** Build the UTM-tagged canonical link placed in the first comment (never in the post body). */
function buildCompanyUtmUrl(canonicalUrl: string, slug: string): string {
  const url = new URL(canonicalUrl);
  url.searchParams.set('utm_source', 'linkedin');
  url.searchParams.set('utm_medium', 'company_page');
  url.searchParams.set('utm_campaign', 'essay_distribution');
  url.searchParams.set('utm_content', slug);
  return url.toString();
}

/** Build a single deterministic Company Page distribution entry from a published MDX `Post`. */
export function buildCompanyPostEntry(
  post: Post,
  options: { siteUrl?: string; companyUrn?: string } = {},
): LinkedInCompanyPostEntry {
  if (post.draft) {
    throw new Error(`Draft post "${post.slug}" cannot enter the LinkedIn Company Page pipeline.`);
  }

  const siteUrl = (options.siteUrl ?? SITE.url).replace(/\/$/, '');
  const companyUrn = options.companyUrn ?? LINKEDIN_COMPANY_URN;
  const canonicalUrl = post.canonical ?? `${siteUrl}${post.href}`;
  const utmUrl = buildCompanyUtmUrl(canonicalUrl, post.slug);
  const markdownAlternateUrl = `${siteUrl}${post.href}/markdown`;

  const answerParagraph = extractAnswerParagraph(post.body);
  const hookLine = buildHookLine(post, answerParagraph);
  const bullets = extractTakeawayBullets(post.body, 3);
  const discussionQuestion = selectDiscussionQuestion(post);
  const hashtags = buildHashtags(post.tags);
  const media = resolveMediaSpec(post, siteUrl);

  // Avoid repeating the hook verbatim when the hook IS the first sentence of the answer paragraph.
  const remainingLead = answerParagraph.startsWith(hookLine)
    ? answerParagraph.slice(hookLine.length).trim()
    : answerParagraph;

  const sections: string[] = [hookLine];

  if (remainingLead.length > 0) {
    sections.push(remainingLead);
  } else {
    sections.push(cleanInlineMarkdown(post.description));
  }

  if (bullets.length > 0) {
    const bulletIntro =
      post.tags.includes('source-review') || post.tags.includes('repository-teardown')
        ? 'What the source inspection covers:'
        : 'Key takeaways from the essay:';
    const formattedBullets = bullets.map((item) => `→ ${item}`).join('\n');
    sections.push(`${bulletIntro}\n${formattedBullets}`);
  }

  sections.push(
    `Published on ${SITE.name} by ${AUTHOR.name} (${post.readingTimeMinutes} min read, ${SITE.license}).`,
  );

  // Bind the shareable blog URL directly in the post body (no first comment).
  sections.push(`Read the full essay: ${canonicalUrl}`);

  sections.push(discussionQuestion);
  sections.push(hashtags.join(' '));

  let bodyText = sections.join('\n\n');
  if (bodyText.length > LINKEDIN_LIMITS.maxCommentaryChars) {
    // Trim bullets gracefully if a post ever approaches the 3,000-char ceiling.
    const bulletIntro =
      post.tags.includes('source-review') || post.tags.includes('repository-teardown')
        ? 'What the source inspection covers:'
        : 'Key takeaways from the essay:';
    const compactBullets = bullets.slice(0, 2).map((item) => `→ ${truncateCleanly(item, 140)}`).join('\n');
    const compactSections = [
      hookLine,
      truncateCleanly(remainingLead || cleanInlineMarkdown(post.description), 360),
      ...(compactBullets ? [`${bulletIntro}\n${compactBullets}`] : []),
      `Published on ${SITE.name} by ${AUTHOR.name} (${post.readingTimeMinutes} min read, ${SITE.license}).`,
      `Read the full essay: ${canonicalUrl}`,
      discussionQuestion,
      hashtags.join(' '),
    ];
    bodyText = compactSections.join('\n\n');
  }

  const firstCommentText = '';

  const advocacyNote = `Personal-profile reshare prompt (${AUTHOR.name}): state the single finding or verification boundary that surprised you most in "${post.title}", and respond to first-hour technical questions.`;

  return {
    slug: post.slug,
    title: post.title,
    date: post.date,
    ...(post.updated ? { updated: post.updated } : {}),
    canonicalUrl,
    utmUrl,
    markdownAlternateUrl,
    wordCount: post.wordCount,
    readingTimeMinutes: post.readingTimeMinutes,
    tags: post.tags,
    hookLine,
    hookLength: hookLine.length,
    bodyText,
    charCount: bodyText.length,
    hashtags,
    discussionQuestion,
    firstCommentText,
    advocacyNote,
    media,
    restPostPayload: {
      author: companyUrn,
      commentary: bodyText,
      visibility: 'PUBLIC',
      distribution: {
        feedDistribution: 'MAIN_FEED',
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      lifecycleState: 'PUBLISHED',
      content: {
        article: {
          source: canonicalUrl,
          title: post.title,
          description: cleanInlineMarkdown(post.description).slice(0, 256),
          // Thumbnail is uploaded separately via Images API; placeholder URN
          // is resolved at publish time in publisher.ts.
          thumbnail: entry_thumbnailPlaceholder(media),
        },
      },
    },
    restFirstCommentTemplate: undefined,
  };
}

/** Placeholder thumbnail URN — resolved at publish time after image upload. */
function entry_thumbnailPlaceholder(_media: LinkedInMediaSpec): string {
  return '{{IMAGE_URN}}';
}

/** Validate a generated Company Page post entry against every skill & repository contract rule. */
export function validateCompanyPostEntry(entry: LinkedInCompanyPostEntry): string[] {
  const issues: string[] = [];

  if (!entry.slug) issues.push('Missing slug.');
  if (entry.hookLength === 0 || entry.hookLength > LINKEDIN_LIMITS.maxHookChars) {
    issues.push(`${entry.slug}: hook length ${entry.hookLength} exceeds ${LINKEDIN_LIMITS.maxHookChars} chars.`);
  }
  if (entry.charCount < 250 || entry.charCount > LINKEDIN_LIMITS.maxCommentaryChars) {
    issues.push(`${entry.slug}: commentary length ${entry.charCount} outside 250..${LINKEDIN_LIMITS.maxCommentaryChars}.`);
  }
  // URLs are now bound inside the post body itself (no first comment).
  if (!entry.bodyText.includes(entry.canonicalUrl)) {
    issues.push(`${entry.slug}: post body is missing the canonical blog URL.`);
  }
  if (
    entry.hashtags.length < LINKEDIN_LIMITS.minHashtags ||
    entry.hashtags.length > LINKEDIN_LIMITS.maxHashtags
  ) {
    issues.push(
      `${entry.slug}: hashtag count ${entry.hashtags.length} outside ${LINKEDIN_LIMITS.minHashtags}..${LINKEDIN_LIMITS.maxHashtags}.`,
    );
  }
  if (!entry.discussionQuestion.endsWith('?')) {
    issues.push(`${entry.slug}: discussion close must end with a question mark.`);
  }
  if (entry.firstCommentText && entry.firstCommentText.includes(entry.utmUrl)) {
    issues.push(`${entry.slug}: first comment should not contain the UTM-tracked canonical URL (URLs now live in the post body).`);
  }
  if (entry.restPostPayload.author !== LINKEDIN_COMPANY_URN && !entry.restPostPayload.author.startsWith('urn:li:organization:')) {
    issues.push(`${entry.slug}: REST payload author "${entry.restPostPayload.author}" is not a LinkedIn organization URN.`);
  }
  for (const { pattern, label } of BANNED_CRINGE_PATTERNS) {
    if (pattern.test(entry.bodyText)) {
      issues.push(`${entry.slug}: banned engagement-bait/cringe pattern matched (${label}).`);
    }
  }

  return issues;
}

/** Build the complete, deterministic LinkedIn Company Page pack across all published MDX posts. */
export function buildCompanyPack(
  posts: readonly Post[],
  options: { siteUrl?: string; companyUrn?: string } = {},
): LinkedInCompanyPack {
  const siteUrl = (options.siteUrl ?? SITE.url).replace(/\/$/, '');
  const companyUrn = options.companyUrn ?? LINKEDIN_COMPANY_URN;
  const companyId = companyUrn.split(':').pop() || LINKEDIN_COMPANY_ID;
  const authorLinkedIn =
    AUTHOR.links.find((link) => link.label === 'LinkedIn')?.href ?? 'https://www.linkedin.com/in/me-aas';

  const published = posts.filter((post) => !post.draft);
  const entries = published.map((post) => buildCompanyPostEntry(post, { siteUrl, companyUrn }));

  const errors = entries.flatMap((entry) => validateCompanyPostEntry(entry));
  if (errors.length > 0) {
    throw new Error(`LinkedIn Company Page pack validation failed:\n${errors.map((e) => `  - ${e}`).join('\n')}`);
  }

  return {
    schemaVersion: 1,
    company: {
      name: SITE.name,
      organizationId: companyId,
      organizationUrn: companyUrn,
      pageUrl: `https://www.linkedin.com/company/${companyId}/`,
      siteUrl,
      authorName: AUTHOR.name,
      authorLinkedInUrl: authorLinkedIn,
      license: SITE.license,
    },
    cadence: {
      postsPerWeek: 3,
      preferredDays: ['Tuesday', 'Wednesday', 'Thursday'],
      preferredWindowsUtc: ['08:00', '13:30'],
      linkPlacement: 'post-body' as const,
    },
    totalPosts: entries.length,
    entries,
  };
}

/** Render the deterministic human-reviewable Markdown catalog for `docs/linkedin/company-post-pack.md`. */
export function renderCompanyPackMarkdown(pack: LinkedInCompanyPack): string {
  const lines: string[] = [
    `# ResearchWithMe — LinkedIn Company Page Distribution Pack`,
    ``,
    `> **GENERATED** by \`npm run linkedin:gen\` from \`content/posts/*.mdx\`. Do not hand-edit; run \`npm run linkedin:verify\` to check for drift.`,
    ``,
    `## Target Surface & Governance`,
    ``,
    `| Property | Value |`,
    `| --- | --- |`,
    `| **Surface** | LinkedIn Company Page (\`LINKEDIN_PAGES\`) |`,
    `| **Organization URN** | \`${pack.company.organizationUrn}\` |`,
    `| **Company Page URL** | ${pack.company.pageUrl} |`,
    `| **Canonical Site** | ${pack.company.siteUrl} |`,
    `| **Author / Advocate** | ${pack.company.authorName} (${pack.company.authorLinkedInUrl}) |`,
    `| **Published Essays Covered** | ${pack.totalPosts} |`,
    `| **Cadence** | ${pack.cadence.postsPerWeek} posts/week (${pack.cadence.preferredDays.join(', ')} at ${pack.cadence.preferredWindowsUtc.join(' or ')} UTC) |`,
    `| **Link Strategy** | Canonical blog URL bound inside the post body; no first comment |`,
    ``,
    `## Queue Summary (${pack.totalPosts} Published Essays)`,
    ``,
    `| # | Date | Slug | Visual Pairing | Hook Chars | Post Chars | Hashtags |`,
    `| --- | --- | --- | --- | ---: | ---: | --- |`,
  ];

  pack.entries.forEach((entry, index) => {
    lines.push(
      `| ${index + 1} | ${entry.date} | \`${entry.slug}\` | \`${entry.media.kind}\` | ${entry.hookLength} | ${entry.charCount} | ${entry.hashtags.length} |`,
    );
  });

  lines.push(``, `---`, ``, `## Publish-Ready Company Page Posts`, ``);

  pack.entries.forEach((entry, index) => {
    lines.push(
      `### ${index + 1}. ${entry.title}`,
      ``,
      `- **Slug:** \`${entry.slug}\` (${entry.date}${entry.updated ? `, updated ${entry.updated}` : ''})`,
      `- **Canonical URL:** ${entry.canonicalUrl}`,
      `- **Media Attachment (\`${entry.media.kind}\`):** \`${entry.media.assetPath}\` — ${entry.media.recommendedDimensions}`,
      `- **Media Alt Text:** ${entry.media.altText}`,
      `- **Hook Length:** ${entry.hookLength} chars · **Total Commentary:** ${entry.charCount} / ${LINKEDIN_LIMITS.maxCommentaryChars} chars`,
      ``,
      `#### Company Page Post Copy`,
      ``,
      '```text',
      entry.bodyText,
      '```',
      ``,
      ...(entry.firstCommentText
        ? ['#### First Comment (post immediately after publishing)', '', '```text', entry.firstCommentText, '```', '']
        : ['#### First Comment', '', '*No first comment — the canonical blog URL is bound inside the post body.*', '']),
      ``,
      `#### Founder Advocacy Prompt`,
      ``,
      `> ${entry.advocacyNote}`,
      ``,
      `---`,
      ``,
    );
  });

  return `${lines.join('\n').trimEnd()}\n`;
}
