import { createHash } from 'node:crypto';

/** Verify the actual HTTP responses, including artifact bytes, on a running build. */
export async function checkAgentSkills(origin) {
  const request = (path) => fetch(new URL(path, origin), {
    redirect: 'manual', signal: AbortSignal.timeout(15000),
  });
  const indexPath = '/.well-known/agent-skills/index.json';
  const response = await request(indexPath);
  if (response.status !== 200 || !response.headers.get('content-type')?.includes('application/json')) {
    throw new Error(`Agent skills index must return JSON with HTTP 200, got ${response.status}.`);
  }
  const index = await response.json();
  if (index.$schema !== 'https://schemas.agentskills.io/discovery/0.2.0/schema.json' ||
      !Array.isArray(index.skills) || index.skills.length === 0) {
    throw new Error('Agent skills index has an invalid schema or empty skills array.');
  }
  const names = new Set();
  const canonicalOrigin = new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://researchwith.me').origin;
  for (const skill of index.skills) {
    if (typeof skill.name !== 'string' || skill.name.length > 64 ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(skill.name) || names.has(skill.name) ||
        skill.type !== 'skill-md' || typeof skill.description !== 'string' ||
        !skill.description.trim() || !/^sha256:[a-f0-9]{64}$/.test(skill.digest)) {
      throw new Error(`Invalid agent skill entry: ${JSON.stringify(skill)}`);
    }
    names.add(skill.name);
    const url = new URL(skill.url);
    if (url.origin !== canonicalOrigin || url.pathname !== `/.well-known/agent-skills/${skill.name}/SKILL.md` || url.search || url.hash) {
      throw new Error(`Unexpected artifact URL for ${skill.name}: ${skill.url}`);
    }
    // In local previews the canonical URL is public, but the bytes must come
    // from the preview server to actually test its deployment packaging.
    const artifact = await request(url.pathname);
    if (artifact.status !== 200) throw new Error(`${url.pathname} returned ${artifact.status}.`);
    const bytes = Buffer.from(await artifact.arrayBuffer());
    const digest = `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
    if (digest !== skill.digest) throw new Error(`Digest mismatch for ${skill.name}.`);
  }
  console.log(`PASS agent skills discovery: HTTP 200, ${names.size} artifacts and byte-exact SHA-256 digests.`);
}
