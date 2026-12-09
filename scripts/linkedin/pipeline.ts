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
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { loadPosts } from '../../lib/content/load';
import {
  buildCompanyPack,
  renderCompanyPackMarkdown,
} from '../../lib/linkedin/pipeline';
import { publishCompanyEntry } from '../../lib/linkedin/publisher';

const OUT_DIR = path.join(process.cwd(), 'docs', 'linkedin');
const JSON_DEST = path.join(OUT_DIR, 'company-post-pack.json');
const MD_DEST = path.join(OUT_DIR, 'company-post-pack.md');

function parseArgs(argv: readonly string[]) {
  let verify = false;
  let publish = false;
  let noFirstComment = false;
  let slug: string | undefined;
  let target: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--verify') verify = true;
    else if (arg === '--publish') publish = true;
    else if (arg === '--no-first-comment') noFirstComment = true;
    else if (arg === '--slug') {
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

  return { verify, publish, noFirstComment, slug, target };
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
