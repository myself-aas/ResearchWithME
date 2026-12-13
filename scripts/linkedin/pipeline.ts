/**
 * Git-native MDX -> LinkedIn Company Page CLI (`scripts/linkedin/pipeline.ts`).
 *
 * Modes:
 *   - `tsx scripts/linkedin/pipeline.ts`            Regenerate deterministic JSON + Markdown pack
 *   - `tsx scripts/linkedin/pipeline.ts --verify`   Assert zero drift between MDX posts and committed pack
 *   - `tsx scripts/linkedin/pipeline.ts --slug <s>` Print publish-ready copy + dry-run REST payload for one essay
 *   - `tsx scripts/linkedin/pipeline.ts --publish --slug <s>`
 *                                                   Publish one essay to `urn:li:organization:144133153`
 *                                                   (requires `LINKEDIN_ACCESS_TOKEN` env var)
 *   - `tsx scripts/linkedin/pipeline.ts --publish-all --publish [--target <company|member>]`
 *                                                   Publish every essay in the pack, with a small delay
 *                                                   between posts to respect LinkedIn rate limits.
 *   - `tsx scripts/linkedin/pipeline.ts --check-permissions [--target <company>]`
 *                                                   Verify OAuth token can post as the target organization.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { loadPosts } from '../../lib/content/load';
import {
  buildCompanyPack,
  renderCompanyPackMarkdown,
} from '../../lib/linkedin/pipeline';
import {
  checkOrganizationPermissions,
  publishCompanyEntry,
} from '../../lib/linkedin/publisher';

const OUT_DIR = path.join(process.cwd(), 'docs', 'linkedin');
const JSON_DEST = path.join(OUT_DIR, 'company-post-pack.json');
const MD_DEST = path.join(OUT_DIR, 'company-post-pack.md');

function parseArgs(argv: readonly string[]) {
  let verify = false;
  let publish = false;
  let publishAll = false;
  let checkPermissions = false;
  let noFirstComment = false;
  let slug: string | undefined;
  let target: string | undefined;
  let delayMs = 3000;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--verify') verify = true;
    else if (arg === '--publish') publish = true;
    else if (arg === '--publish-all') publishAll = true;
    else if (arg === '--check-permissions') checkPermissions = true;
    else if (arg === '--no-first-comment') noFirstComment = true;
    else if (arg === '--delay') {
      delayMs = Number.parseInt(argv[i + 1] ?? '3000', 10) || 3000;
      i += 1;
    } else if (arg === '--slug') {
      slug = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--slug=')) {
      slug = arg.slice('--slug='.length);
    } else if (arg === '--target') {
      target = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--target=')) {
      target = arg.slice('--target='.length);
    }
  }

  return { verify, publish, publishAll, checkPermissions, noFirstComment, slug, target, delayMs };
}

/**
 * Resolve a local media asset to bytes for LinkedIn upload.
 * Reads from `public/` paths on disk; returns `undefined` if the file
 * doesn't exist so the publisher can proceed without media.
 */
async function resolveMediaAsset(media: {
  kind: 'native-video' | 'cover-image' | 'opengraph-card';
  assetPath: string;
  altText: string;
}): Promise<{ bytes: Uint8Array; title: string } | undefined> {
  // Resolve relative to the workspace root.
  const workspaceRoot = process.cwd();
  const assetPath = media.assetPath.startsWith('public/')
    ? path.join(workspaceRoot, media.assetPath)
    : path.join(workspaceRoot, media.assetPath);

  if (!existsSync(assetPath)) {
    console.warn(`⚠️  Media asset not found on disk: ${media.assetPath} — skipping upload.`);
    return undefined;
  }

  const buffer = await readFile(assetPath);
  return {
    bytes: new Uint8Array(buffer),
    title: media.altText.slice(0, 256),
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const posts = loadPosts({ includeDrafts: false });
  const pack = buildCompanyPack(posts);

  // Verify referenced local assets actually exist in `public/`.
  for (const entry of pack.entries) {
    if (entry.media.assetPath.startsWith('public/')) {
      const fullPath = path.join(process.cwd(), entry.media.assetPath);
      if (!existsSync(fullPath)) {
        throw new Error(`Missing visual asset on disk for "${entry.slug}": ${entry.media.assetPath}`);
      }
    }
  }

  const jsonContent = `${JSON.stringify(pack, null, 2)}\n`;
  const mdContent = renderCompanyPackMarkdown(pack);

  if (args.verify) {
    if (!existsSync(JSON_DEST) || readFileSync(JSON_DEST, 'utf8') !== jsonContent) {
      throw new Error(`Stale ${path.relative(process.cwd(), JSON_DEST)}; run npm run linkedin:gen.`);
    }
    if (!existsSync(MD_DEST) || readFileSync(MD_DEST, 'utf8') !== mdContent) {
      throw new Error(`Stale ${path.relative(process.cwd(), MD_DEST)}; run npm run linkedin:gen.`);
    }
    console.log(
      `PASS LinkedIn Company Page pack: ${pack.totalPosts} published essays verified, deterministic, and drift-free.`,
    );
    return;
  }

  if (args.checkPermissions) {
    const rawUrn =
      args.target === 'company'
        ? process.env.LINKEDIN_COMPANY_URN ?? 'urn:li:organization:144133153'
        : args.target ?? 'urn:li:organization:144133153';

    const normalizedUrn = rawUrn.startsWith('urn:li:organization:')
      ? rawUrn
      : /^\d+$/.test(rawUrn)
        ? `urn:li:organization:${rawUrn}`
        : rawUrn;

    console.log(`Checking LinkedIn organization permissions for ${normalizedUrn}...\n`);

    const token = (process.env.LINKEDIN_ACCESS_TOKEN ?? '').trim();
    if (!token) {
      throw new Error('Missing LINKEDIN_ACCESS_TOKEN. Pass --check-permissions with a valid token env var.');
    }

    const result = await checkOrganizationPermissions(token, normalizedUrn);
    console.log(JSON.stringify(result, null, 2));
    if (!result.authorized) {
      throw new Error(`Not authorized to post as ${normalizedUrn}: ${result.message}`);
    }
    console.log('\n✅ Organization permission check passed — ready to publish.');
    return;
  }

  if (args.publishAll) {
    if (!args.publish) throw new Error('--publish-all requires explicit --publish; refusing to create posts during a dry run.');
    const authorUrn =
      args.target === 'member'
        ? 'member'
        : args.target === 'company'
          ? process.env.LINKEDIN_COMPANY_URN
          : args.target;

    console.log(
      `Publishing all ${pack.entries.length} essays to LinkedIn (target=${args.target ?? 'company'}, delay=${args.delayMs}ms between posts)...\n`,
    );

    const results: Array<{
      slug: string;
      status: 'published' | 'comment-error' | 'failed';
      postUrn?: string;
      commentUrn?: string;
      commentError?: string;
      error?: string;
    }> = [];

    for (let i = 0; i < pack.entries.length; i += 1) {
      const entry = pack.entries[i];
      const label = `[${i + 1}/${pack.entries.length}] ${entry.slug}`;
      try {
        const result = await publishCompanyEntry(entry, {
          dryRun: false,
          postFirstComment: !args.noFirstComment,
          authorUrn,
          mediaResolver: resolveMediaAsset,
        });

        let status: 'published' | 'comment-error' = 'published';
        if (result.commentError) {
          status = 'comment-error';
          console.error(`${label}: ⚠️  post ${result.postUrn} live, but first comment failed (${result.commentError.status}): ${result.commentError.message}`);
        } else {
          console.log(`${label}: ✅ published ${result.postUrn}`);
        }

        results.push({
          slug: entry.slug,
          status,
          postUrn: result.postUrn,
          commentUrn: result.commentUrn,
          commentError: result.commentError?.message,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`${label}: ❌ failed — ${message}`);
        results.push({ slug: entry.slug, status: 'failed', error: message });
      }

      if (i < pack.entries.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, args.delayMs));
      }
    }

    const publishedCount = results.filter((r) => r.status !== 'failed').length;
    const failedCount = results.filter((r) => r.status === 'failed').length;
    const commentErrorCount = results.filter((r) => r.status === 'comment-error').length;

    console.log(
      `\n=== Publish Summary ===\n${results.length} total · ${publishedCount} succeeded (${commentErrorCount} with comment warning) · ${failedCount} failed`,
    );

    const summaryPath = path.join(OUT_DIR, 'publish-all-summary.json');
    writeFileSync(summaryPath, `${JSON.stringify({ total: results.length, publishedCount, commentErrorCount, failedCount, results }, null, 2)}\n`, 'utf8');
    console.log(`Summary written to ${path.relative(process.cwd(), summaryPath)}`);

    if (failedCount > 0) {
      throw new Error(`${failedCount} of ${results.length} posts failed to publish (see ${path.relative(process.cwd(), summaryPath)} for details).`);
    }
    return;
  }

  if (args.slug || args.publish) {
    if (!args.slug) {
      throw new Error('Pass --slug <post-slug> when inspecting or publishing an essay.');
    }
    const entry = pack.entries.find((item) => item.slug === args.slug);
    if (!entry) {
      throw new Error(
        `Published essay "${args.slug}" not found. Available slugs: ${pack.entries.map((e) => e.slug).join(', ')}`,
      );
    }

    const result = await publishCompanyEntry(entry, {
      dryRun: !args.publish,
      postFirstComment: !args.noFirstComment,
      authorUrn:
        args.target === 'member'
          ? 'member'
          : args.target === 'company'
            ? process.env.LINKEDIN_COMPANY_URN
            : args.target,
      mediaResolver: args.publish ? resolveMediaAsset : undefined,
    });

    console.log(JSON.stringify(result, null, 2));
    if (result.commentError) {
      console.error(
        `⚠️  LinkedIn publish partial success: post ${result.postUrn} is live, but the first comment was not posted (${result.commentError.status}): ${result.commentError.message}`,
      );
    }
    return;
  }

  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(JSON_DEST, jsonContent, 'utf8');
  writeFileSync(MD_DEST, mdContent, 'utf8');
  console.log(
    `Generated LinkedIn Company Page pack (${pack.totalPosts} essays) -> docs/linkedin/company-post-pack.{json,md}`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
