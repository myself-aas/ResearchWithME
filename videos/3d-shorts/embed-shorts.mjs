/**
 * Inserts the explainer short directly after each post's lead paragraph.
 *
 * Idempotent: a post that already carries its <Video> embed is skipped, so
 * re-running after a caption change does not stack embeds.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(process.cwd());
const POSTS = join(ROOT, 'content/posts');
const revision = JSON.parse(readFileSync(join(ROOT, 'docs/writing/revision-manifest.json'), 'utf8'));

const alias = {
  'grape-berry-temperature-forecasting-cover': 'grape-berry-temperature-forecasting-fam-lstm',
  'selective-walnut-vibration-harvesting-cover':
    'selective-walnut-vibration-harvesting-coupling-model',
};
const bySlug = new Map(revision.posts.map((p) => [p.slug, p]));

const covers = (await import('node:fs')).readdirSync(join(ROOT, 'public/images/covers'))
  .filter((f) => f.endsWith('.webp'))
  .sort();

let inserted = 0;
let skipped = 0;

for (const file of covers) {
  const cover = file.replace(/\.webp$/, '');
  const slug = alias[cover] ?? cover;
  const entry = bySlug.get(slug);
  if (!entry) throw new Error(`no manifest entry for ${slug}`);

  const path = join(POSTS, entry.file);
  if (!existsSync(path)) throw new Error(`missing post ${entry.file}`);
  let src = readFileSync(path, 'utf8');

  if (src.includes(`/videos/${slug}.mp4`)) {
    skipped++;
    continue;
  }

  // Split frontmatter from body on the closing delimiter.
  const fmEnd = src.indexOf('\n---', 4);
  if (fmEnd === -1) throw new Error(`no frontmatter close in ${entry.file}`);
  const head = src.slice(0, fmEnd + 4);
  const body = src.slice(fmEnd + 4);

  // First paragraph = first non-empty block before any heading.
  const parts = body.split(/\n\s*\n/);
  let leadIndex = parts.findIndex((p) => p.trim() && !p.trim().startsWith('#') && !p.trim().startsWith('---'));
  if (leadIndex === -1) throw new Error(`no lead paragraph in ${entry.file}`);

  const embed = [
    '',
    `<Video`,
    `  src="/videos/${slug}.mp4"`,
    `  poster="/images/covers/${cover}.webp"`,
    `  title="3D explainer: ${entry.file.replace(/\.mdx$/, '').replace(/-/g, ' ')}"`,
    `  caption="A five-second 3D explainer for this post. Silent and loopable; the artwork is the post cover, rendered under the site's locked motion tokens."`,
    `/>`,
  ].join('\n');

  parts.splice(leadIndex + 1, 0, embed);
  writeFileSync(path, head + parts.join('\n\n'));
  inserted++;
}

console.log(`inserted ${inserted}, skipped ${skipped} (already embedded)`);
