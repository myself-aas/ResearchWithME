import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';

const root = process.cwd();
const skillsDir = path.join(root, 'public/.well-known/agent-skills');
const output = path.join(root, 'lib/skills/discovery.generated.json');
const namePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const entries = readdirSync(skillsDir, { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .map(entry => {
    if (entry.name.length > 64 || !namePattern.test(entry.name)) {
      throw new Error(`Invalid skill directory: ${entry.name}`);
    }
    const file = path.join(skillsDir, entry.name, 'SKILL.md');
    const bytes = readFileSync(file);
    const { data } = matter(bytes.toString('utf8'));
    if (data.name !== entry.name || typeof data.description !== 'string' ||
        !data.description.trim() || data.description.length > 1024) {
      throw new Error(`Invalid name or description in ${file}`);
    }
    return {
      name: entry.name,
      type: 'skill-md',
      description: data.description,
      path: `/.well-known/agent-skills/${entry.name}/SKILL.md`,
      digest: `sha256:${createHash('sha256').update(bytes).digest('hex')}`,
    };
  }).sort((a, b) => a.name.localeCompare(b.name, 'en'));
if (!entries.length) throw new Error('No published skills found.');
const content = `${JSON.stringify(entries, null, 2)}\n`;
if (process.argv.includes('--verify')) {
  if (readFileSync(output, 'utf8') !== content) {
    throw new Error('Agent skills discovery data is stale; run npm run skills:gen.');
  }
  console.log(`PASS agent skills discovery data: ${entries.length} artifacts, byte-exact digests.`);
} else {
  writeFileSync(output, content);
  console.log(`Generated ${path.relative(root, output)} for ${entries.length} skills.`);
}
