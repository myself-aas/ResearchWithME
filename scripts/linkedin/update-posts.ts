/** Explicit, mapped in-place updates only; preview is the default. */
import { loadPosts } from '../../lib/content/load';
import { buildCompanyPack } from '../../lib/linkedin/pipeline';
import { exchangeRefreshToken } from '../../lib/linkedin/publisher';
import { updateCompanyPosts, validatePostMappings } from '../../lib/linkedin/update';

async function main() {
  const args = process.argv.slice(2);
  if (args.some(arg => !['--apply', '--mapping-env'].includes(arg))) throw new Error('Usage: tsx scripts/linkedin/update-posts.ts --mapping-env [--apply]');
  if (!args.includes('--mapping-env')) throw new Error('Pass --mapping-env with LINKEDIN_POST_MAPPINGS containing the reviewed JSON mapping.');
  // Environment is useful in Actions; a local file can be read into this variable by the operator.
  const raw = process.env.LINKEDIN_POST_MAPPINGS ?? '';
  const entries = buildCompanyPack(loadPosts({ includeDrafts: false })).entries;
  const mappings = validatePostMappings(JSON.parse(raw), entries);
  let accessToken = (process.env.LINKEDIN_ACCESS_TOKEN ?? '').trim();
  if (!accessToken && process.env.LINKEDIN_REFRESH_TOKEN && process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET) {
    accessToken = await exchangeRefreshToken({ clientId: process.env.LINKEDIN_CLIENT_ID, clientSecret: process.env.LINKEDIN_CLIENT_SECRET, refreshToken: process.env.LINKEDIN_REFRESH_TOKEN, fetchImpl: fetch });
  }
  const result = await updateCompanyPosts({ mappings, entries, accessToken, apply: args.includes('--apply'), companyUrn: process.env.LINKEDIN_COMPANY_URN || undefined, apiVersion: process.env.LINKEDIN_API_VERSION || undefined });
  console.log(JSON.stringify(result, null, 2));
  if (result.posts.some(post => 'status' in post && post.status === 'failed') || ('stoppedEarly' in result && result.stoppedEarly)) process.exitCode = 1;
}

main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; });
