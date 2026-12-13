# ResearchWithMe — LinkedIn Company Page Strategy & Automation Pipeline

This directory holds the **Git-native MDX → LinkedIn Company Page (`urn:li:organization:144133153`)** distribution pipeline for [`researchwith.me`](https://researchwith.me).

In accordance with **`AGENTS.md` §0** (single-author static MDX blog; no runtime database, no user accounts, no admin UI, zero client-bundle overhead), the entire LinkedIn pipeline runs at **build/CLI time** from `content/posts/*.mdx`, emits deterministic, version-controlled artifacts in `docs/linkedin/`, and exposes an optional operator-invoked CLI and GitHub Actions `workflow_dispatch` publisher.

---

## 1. Architecture & Files

```text
content/posts/*.mdx                 22 published MDX essays (canonical source of truth)
  └─ npm run linkedin:gen           (scripts/linkedin/pipeline.ts)
       ├─ lib/linkedin/pipeline.ts  Pure, deterministic extractor + formatter + validator
       ├─ lib/linkedin/publisher.ts CLI-only LinkedIn REST API v2 client (dry-run by default)
       ├─ docs/linkedin/company-post-pack.json   Machine-readable queue + /rest/posts payloads
       └─ docs/linkedin/company-post-pack.md     Human-reviewable copy + first-comment links
```

### Commands

```bash
# Regenerate docs/linkedin/company-post-pack.{json,md} after adding/editing an MDX essay
npm run linkedin:gen

# Verify zero drift between content/posts/*.mdx and the committed LinkedIn pack (wired into npm run quality & CI)
npm run linkedin:verify

# Inspect the dry-run LinkedIn REST API payload + first comment for a single essay
npm run linkedin:preview -- grape-berry-temperature-forecasting-fam-lstm

# Operator-only live publish to urn:li:organization:144133153 (requires LINKEDIN_ACCESS_TOKEN)
LINKEDIN_ACCESS_TOKEN="..." npx tsx scripts/linkedin/pipeline.ts --publish --slug grape-berry-temperature-forecasting-fam-lstm
```

You can also trigger dry-run previews or live dispatches from GitHub Actions via **`.github/workflows/linkedin-company-pipeline.yml`** (`Actions → LinkedIn Company Page Pipeline → Run workflow`), supplying `slug` and `mode` (`dry-run` or `publish`).

---

## Update already-published company posts (no duplicates)

Use the **LinkedIn update existing company posts** manual GitHub Actions workflow, or run
`scripts/linkedin/update-posts.ts` locally. This is separate from the create-post
pipeline. It never creates or deletes posts. Supply a reviewed JSON array mapping
published essay slugs to existing company post URNs (share or ugcPost):

```json
[{"slug":"YOUR-PUBLISHED-ESSAY-SLUG","postUrn":"urn:li:share:YOUR-NUMERIC-POST-ID"}]
```

Replace the example values with real, verified mappings; map each target explicitly.
Preview first: the workflow reads all mapped posts using `r_organization_social`,
checks each is published and authored by the configured organization, and displays
existing and proposed commentary, including the canonical URL and hashtags. Review
all mappings and text before selecting **apply** with the same mappings. Apply
requires `w_organization_social` and an eligible page admin role, and replaces the
whole commentary with the generated copy. It stops on the first update error and
reports partial progress. Both scopes require appropriate LinkedIn app access.

For local use, set `LINKEDIN_POST_MAPPINGS` to the JSON and run:

```bash
npx tsx scripts/linkedin/update-posts.ts --mapping-env          # read-only preview
npx tsx scripts/linkedin/update-posts.ts --mapping-env --apply  # update after review
```

Both modes require the existing LinkedIn credentials in the environment; preview
also accesses the LinkedIn API. Do not put credentials in the mapping. The pipeline
cannot discover which essay belongs to an old post reliably: obtain and review URNs
from LinkedIn or an authorized export. It does not automatically match by title or
create a replacement if a mapping is missing. It cannot guarantee all page posts are
covered unless the supplied list is complete.

**Images cannot be retrofitted by this path.** LinkedIn's Posts API lists commentary,
CTA, landing page, lifecycle state and ad context as updatable fields, not post media.
Existing banners remain unchanged; adding a banner may require a separate manual or
replacement-post decision. See the [Posts API update documentation](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api#update-posts).

The separate `--publish-all` creation mode now requires explicit `--publish`; a
bulk dry run without that flag fails closed instead of creating posts.

---

## 2. Company Page Strategy (`HUMAN` Framework — `linkedin-company-pages`)

Target page: **https://www.linkedin.com/company/144133153/** (`urn:li:organization:144133153`)

### H — Hub, Not Megaphone (Positioning & Copy)

LinkedIn company pages receive ~1–5% of organic feed allocation, so the page serves as the **official credibility hub, indexable entity record, and citation anchor** for ResearchWithMe:

- **Company Name:** `ResearchWithMe`
- **Tagline (≤120 chars):**
  `Open science, reviewed in public. Source-inspected essays on research papers, open-source code, and reproducibility.`
- **Website URL:** `https://researchwith.me`
- **Industry:** Research Services / Technology, Information and Internet
- **Company Size:** 1 employee (single-author independent publication by Ashif Ahmed Shuvo)
- **Custom Button:** `Visit website` → `https://researchwith.me/blog`
- **About / Overview Copy (answer-first for Google SEO & AI/GEO citation):**
  > ResearchWithMe (`reme.`) is an open-access technical publication by Ashif Ahmed Shuvo dedicated to close readings of peer-reviewed research papers and open-source software repositories. Every essay answers the questions an abstract or README leaves out: whether reported benchmarks survive inspection, where a codebase places its trust and operational boundaries, and which claims hold up against pinned commits and primary sources.
  >
  > Published from git as static MDX under a Creative Commons Attribution 4.0 (CC BY 4.0) license, the archive pairs answer-first prose with interactive verification matrices, reproducible engineering playbooks, and machine-readable feeds (`/rss.xml`, `/feed.json`, `/llms.txt`).
- **Specialties (up to 20 indexed keywords):**
  `Reproducible Research`, `Open Science`, `Source Code Review`, `Machine Learning`, `Precision Agriculture`, `Earth Observation`, `Foundation Models`, `Edge AI`, `Computer Vision`, `Benchmarking`, `Data Engineering`, `Distributed Systems`, `Application Security`, `Statistical Methodology`, `Technical Writing`

### U — Unleash Founder Advocacy

Because personal profiles earn 5–8× the engagement of company pages, every Company Page post in `company-post-pack.md` includes a **Founder Advocacy Prompt** for [`linkedin.com/in/me-aas`](https://www.linkedin.com/in/me-aas):
1. Publish the visual/video post on the **ResearchWithMe Company Page** (`urn:li:organization:144133153`).
2. Immediately post the **First Comment** containing the UTM-tracked canonical essay link and plain-Markdown agent link.
3. Within the first 30 minutes, quote-share or post a companion personal observation from `linkedin.com/in/me-aas` naming the single most surprising caveat or commit-level finding — never copy-pasting identical text.

### M — Move in the First Hour

- Schedule Company Page posts during consistent weekday windows (**Tuesday, Wednesday, Thursday at 08:00 or 13:30 UTC**, 3 posts/week).
- Reply to substantive technical comments within the first 60–90 minutes to compound dwell and thread depth.

### A — Anchor Page-Appropriate Content

Every generated entry enforces the craft rules from `linkedin-post-writer`, `linkedin-posts`, `linkedin-ghostwriting`, and `linkedin-company-pages`:
- **Hook within the fold:** Opening line is ≤210 characters (targeting ~140 chars on mobile) so it wins the *"…see more"* expand without clickbait.
- **Visual pairing on 100% of posts:**
  - **20 essays** pair directly with their native 32-second `1920×1080` silent 3D explainer MP4 (`public/videos/<slug>.mp4`) + 3D studio poster (`public/images/covers/...`).
  - **1 essay** (`prithvi-eo-2-0-multi-temporal-foundation-model`) pairs with its dedicated cover illustration (`public/images/prithvi-temporal-layers.jpeg`).
  - **1 essay** (`welcome-to-the-new-researchwithme`) pairs with its generated `1200×630` Open Graph card (`/blog/welcome-to-the-new-researchwithme/opengraph-image`).
- **Canonical URL in the post commentary:** Generated copy includes the article URL directly; hashtags are included at the end. First comments are optional and disabled by default.
- **No engagement bait or broetry:** Validated automatically by `validateCompanyPostEntry` (forbids *"Agree?"*, *"Thoughts?"*, *"I'm thrilled to announce"*, *"Comment YES"*, *"Repost if this resonated"*). Every post closes with a specific, domain-relevant technical question.

### N — Nurture Cadence & Honest Measurement

- **7.5-week initial runway:** At 3 posts/week (Tue/Wed/Thu), the 22 published essays provide a complete 7.5-week editorial calendar with zero repetition.
- **Honest telemetry:** Track native LinkedIn Page Analytics (impressions, video views, clicks, saves, followers) alongside Cloudflare Web Analytics / UTM referrals (`utm_source=linkedin&utm_medium=company_page`). Never fabricate engagement metrics in repository docs.

---

## 3. GitHub Actions Variables, Secrets & OAuth 2.0 Setup

No secrets are stored in the repository (`AGENTS.md` §17 rule 2). Configure credentials in **GitHub → Repository Settings → Secrets and variables → Actions**:

### GitHub Actions Variables (`vars.*` — non-sensitive configuration)

| Variable | Example / Default | Purpose |
| --- | --- | --- |
| `LINKEDIN_CLIENT_ID` | `86z5eexso9z5rw` | Your LinkedIn Developer App (`reme.`) Client ID, used when exchanging `LINKEDIN_REFRESH_TOKEN`. |
| `LINKEDIN_COMPANY_URN` | `urn:li:organization:144133153` | Target LinkedIn Company Page URN when `target = company`. |
| `LINKEDIN_AUTHOR_URN` | *(optional)* `urn:li:organization:144133153`, `urn:li:person:<sub>`, or `member` | Optional explicit author override when `--target` is not specified. |
| `LINKEDIN_API_VERSION` | `202604` | LinkedIn versioned REST API header (`YYYYMM`). |

### GitHub Actions Secrets (`secrets.*` — encrypted credentials)

| Secret | Required? | Purpose |
| --- | --- | --- |
| `LINKEDIN_ACCESS_TOKEN` | Yes (unless refresh-token flow is set) | 60-day (`5,184,000s`) OAuth 2.0 Bearer access token. |
| `LINKEDIN_CLIENT_SECRET` | Optional (for auto-refresh) | Primary Client Secret from the LinkedIn Developer Portal **Auth** tab. |
| `LINKEDIN_REFRESH_TOKEN` | Optional (for auto-refresh) | 365-day OAuth 2.0 refresh token (issued for approved Marketing / Community Management apps) so CI automatically rotates expired access tokens without manual intervention. |

### Scope Check: Company Page (`w_organization_social`) vs. Personal Profile (`w_member_social`)

In the LinkedIn Developer Portal (**Products** & **Auth** tabs for app `reme.`):
1. **Personal Profile Posting (`target: member`):** Works immediately with **Sign In with LinkedIn using OpenID Connect** + **Share on LinkedIn** (`openid`, `profile`, `email`, `w_member_social`). At runtime, `publisher.ts` calls `/v2/userinfo` to resolve `urn:li:person:<sub>` automatically.
2. **Company Page Posting (`target: company`, `urn:li:organization:144133153`):** Requires enabling the **Community Management API** (or **Advertising API**) product on the LinkedIn app so your token includes `w_organization_social` (plus `r_organization_social` for first-comment threads), and authenticating as a **Super Admin / Content Admin** of organization `144133153`.
3. **Authorized Redirect URL:** Add `https://www.linkedin.com/developers/tools/oauth/redirect` (for LinkedIn's official OAuth 2.0 Token Generator) or `http://localhost:8787/callback` (for a one-time local 3-legged OAuth exchange) under **Auth → OAuth 2.0 settings → Authorized redirect URLs for your app**.
