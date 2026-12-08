# AdSense Readiness Audit — ResearchWithMe

**Audit date**: 2026-12-01
**Skill**: `adsense-site-auditor` (github.com/lucashenriquediniz/adsense-site-auditor), reference snapshot 2026-06-16
**Target**: local production build of `4eae654` served at `http://127.0.0.1:3105` (the sandbox cannot reach `https://researchwith.me`; production-domain rows are marked accordingly)
**Mode**: Pre-Application Audit
**Site type**: Blog/News (research reviews & analysis) with an interactive archive assistant → standard ADS requirements apply; tool/quiz rubrics not triggered (the assistant is a site feature, not a tool page — see ADS-CONTENT-ORIGINAL)
**Doc refresh caveat**: `support.google.com` is unreachable from this sandbox, so the 2026-06-16 reference snapshot was **not** refreshed against live docs. If live Google docs conflict with this audit, the live docs win.

---

## Pre-Flight Completeness Gate

| Gate item | Result | Evidence |
| --- | --- | --- |
| 1. ADS-COMPLETE-01 (four conditions) | **Pass — 0/4 fails** | About exists (348 visible words); Contact is real (387 words, GitHub channels); no Coming-Soon tool pages; all 9 homepage nav links followed, none broken |
| 2. ADS-AUTHOR-01 (publisher identity) | **Pass — 0 fails** | Real name "Ashif Ahmed Shuvo", role, bio, GitHub profile linked (about page + `lib/site.ts` AUTHOR) |
| 3. ADS-COMPLETE-02 (minimum content) | **Pass** | 17 of 19 posts ≥ 1200 rendered main-content words (threshold: ≥ 3 posts) |
| 4. Bulk page sample (ADS-CONTENT-03) | **Pass** | All 19 posts measured (`analyze_text_depth.py`): min 1083, max 7545 rendered words; every post ≥ 450-word bar; no near-duplicate groups (`check_duplicates.py`, 12 URLs) |

**Gate decision: 0 Blockers → proceed to full requirement audit.**

One WARN from `check_completeness.py` is carried into the full audit as a finding, not a gate failure: the homepage shows the strong unfinished-marker string **"under construction"** — it is the *title* of the published essay "Tooling notes, still under construction" (`draft: false`, updated 2026-11-26, 1083 rendered words). The essay is complete; the marker is a title-wording issue. See finding HIGH-01. The `placeholder` strings matched on `/assistant`, `/search`, and `/blog` during the sweep are HTML `placeholder=` input attributes (standard UI), and the `todo` match inside the essay is a figure-data ID (`"label": "Still to write"`) — neither is placeholder content.

---

## Decision

**Ready after fixes** — do **not** apply until the Blocker and High findings below are resolved and the production-domain re-verification tasks are done.

No structural blockers: the completeness gate passed 0/4, publisher identity verifies, and content depth/originality are strong. The open items are scoped content edits (privacy policy disclosures), one title reword, and production-side confirmations this sandbox cannot make.

### Verdict counts (per the reference's decidability rules)

| Class | Count | This audit |
| --- | --- | --- |
| `auto` | 35 | 19 Pass (checks ran), 5 Fail, 3 Unknown, 8 N/A |
| `judgement` | 34 | 30 Pass (reviewed, evidence quoted below), 4 N/A (reasons given) |
| `owner` | 12 | 0 answered, 11 Unknown, 1 N/A |

A `Ready` verdict is **not** available: 5 auto rows Fail, 3 auto rows are Unknown, and 11 owner attestations are outstanding. 46 of 81 items were never machine-verified — the reader deciding whether to submit is entitled to know that.

---

## Blockers

### BLOCKER-01: ADS-PRIV-01 — Privacy policy does not disclose Google-products data practices

**Requirement**: Publish and follow a privacy policy that discloses data collection, sharing, and use caused by Google products, including cookies, web beacons, IP addresses, or other identifiers.

**Evidence** (`app/privacy/page.tsx`, lines 61, 72, served at `/privacy`):
- "There are no cookies. No session identifier, no consent banner, and no fingerprinting script."
- "no analytics script. The site ships zero third-party…"
- The page currently says "no advertising" — accurate today, but it contains **no** disclosure of Google cookies, web beacons, or IP usage, and it will directly contradict AdSense serving the moment ads go live.

**Fix action**:
1. Add a "Google AdSense / advertising" section to `/privacy` disclosing: third-party vendors (Google) use cookies/web beacons to serve ads; DoubleClick cookie usage; IP addresses used for ads measurement/frequency capping; opt-out links (Google Ads Settings, aboutads.info, youronlinechoices.eu).
2. Update the "no cookies / no advertising" copy to scope it to the pre-ads state or remove it once ads serve.
3. Keep the page reachable from the footer (it already is).

**Acceptance criteria**: `/privacy` contains Google cookie/beacon/IP disclosure + opt-out links; no copy claims "no advertising" while ads serve.

**Effort**: ~1 hour. **Priority**: Blocker.

---

## High Risks

### HIGH-01: ADS-COMPLETE-01 — "under construction" marker on the homepage (post title)

**Evidence**: `check_completeness.py` → `[WARN] ADS-COMPLETE-01 home page is finished — unfinished marker (strong): 'under construction'`. The string appears in the homepage post list, the blog index, search results, and the post's `<title>`/OG/JSON-LD. The essay itself is complete and honestly discloses its open sections.

**Severity note**: the reference table maps ADS-COMPLETE-01 → Blocker, but the skill's own four-condition gate scores **0/4 fails = Pass**, and the flagged text is a published essay's title, not an unfinished page. Classified **High** here; the conservative path (retitle before applying) is cheap and recommended.

**Fix action**: retitle the post (e.g. "Tooling notes for a research kit"), keep or redirect the slug `/blog/tooling-notes-under-construction` (the slug itself also contains the marker — a 301 from the old slug is the clean fix), update `content/posts/*.mdx` frontmatter + homepage listing.

**Acceptance criteria**: re-run `check_completeness.py` → no strong marker on `/`.

**Effort**: ~30 min. **Priority**: High.

### HIGH-02: ADS-PRIV-02 — No third-party-cookie/beacon disclosure for ads

Same root cause as BLOCKER-01; the disclosure section added there satisfies this row. Status tracked separately per the checklist rules.

### HIGH-03: ADS-PRIV-04 — No consent mechanism for EEA/UK ad traffic

**Evidence**: `/privacy` states "no consent banner"; no CMP exists anywhere in the codebase. Not applicable *today* (zero Google products on the site), but applicable to the planned monetization mode — Google's EU user consent policy requires a certified CMP (or Google's ads consent flow) before serving ads to EEA/UK users.

**Fix action**: integrate a Google-certified CMP before enabling ads for EEA/UK traffic; document it in `/privacy`.

**Effort**: 2–4 hours (CMP integration) + policy copy. **Priority**: High (before EEA/UK ad serving).

### HIGH-04: ADS-CRAWL-06 / ADS-CRAWL-07 / ADS-CONTENT-OVERLAP — production-side Unknowns

- **ADS-CRAWL-06 (DNS/TLS/uptime)**: `check_technical.py` WARN — local target is HTTP by design; uptime "not observed — one request cannot establish reliability over time." Needs production monitoring, not an audit run.
- **ADS-CRAWL-07 (sitemap)**: local `sitemap.xml` is well-formed and advertises 29 absolute `https://researchwith.me/…` URLs; the script's ERR is a host-mismatch artifact of auditing a local build (0 of 29 URLs are in-host for `127.0.0.1`), and production-host verification failed with SSLError from the sandbox. Re-run against production before applying.
- **ADS-CONTENT-OVERLAP**: `check_duplicates.py` prints a permanent MISSING — no SERP comparison was made (the script performs no search; this sandbox has no search access). Needed: retrieve top-5 SERP results for 2–3 representative posts and compare text overlap (<40% safe, 40–60% monitor, >60% High Risk).

---

## Medium Risks

### MEDIUM-01: ADS-TXT-02 — No ads.txt

**Evidence**: `GET /ads.txt` → 404. Publishing ads.txt is recommended to prevent unauthorized inventory selling; the Google seller line can only be added once the AdSense publisher ID exists.

**Fix action**: after account creation, add `public/ads.txt` with `google.com, pub-XXXX, DIRECT, f08c47fec0942fa0`.

**Effort**: 5 min once ID exists. **Priority**: Medium.

---

## Additional observation (not an AdSense requirement ID)

`app/opengraph-image.tsx` and `app/blog/[slug]/opengraph-image.tsx` paint text with `semanticLight.canvas`, which resolves to the page background in the OG renderer — social/link-preview images currently have invisible text. Not in the ADS checklist, but it degrades content presentation on every share; tracked separately from this audit.

---

## Exhaustive Checklist

Every requirement ID in `references/adsense-requirements.md` appears exactly once. Marker key: `auto` = script-observed, `judgement` = reviewer-assessed, `owner` = owner attestation required.

| ID | Marker | Status | Evidence | Next action |
| --- | --- | --- | --- | --- |
| ADS-ELIG-01 | owner | Unknown | No owner/account context available in sandbox | Owner confirms age/eligibility context |
| ADS-ELIG-02 | owner | Unknown | Cannot inspect existing AdSense accounts | Owner confirms no duplicate account |
| ADS-ELIG-03 | judgement | Pass | Sections C–H reviewed below; no prohibited content found in sampled pages | — |
| ADS-ELIG-04 | auto | N/A | Self-hosted Next.js site; not Blogger/YouTube/hosted partner | — |
| ADS-OWN-01 | owner | Unknown | Repo access exists; `<head>` injection path present (`app/layout.tsx`); control attestation outstanding | Owner confirms domain/control |
| ADS-OWN-02 | owner | Unknown | DNS/registration not verifiable from sandbox; canonical/sitemap/robots all point to researchwith.me | Owner confirms domain ownership |
| ADS-OWN-03 | auto | Pass | 59/59 browser specs pass against production build; head/body structure intact; JS renders normally | — |
| ADS-SITE-01 | owner | Unknown | No AdSense dashboard access | Check site status in dashboard after adding |
| ADS-SITE-02 | owner | Unknown | Meta-tag or ads.txt verification is deployable (app router); cannot confirm flow without account | Confirm one working method after account creation |
| ADS-TXT-01 | auto | N/A | No ads.txt published and no publisher ID exists yet; row activates once account exists | Re-check after publisher ID issued |
| ADS-TXT-02 | auto | Fail | `GET /ads.txt` → 404 (observed) | Add public/ads.txt with Google line once ID exists (MEDIUM-01) |
| ADS-CONTENT-01 | judgement | Pass | 19 posts + about/contact/privacy sampled; original first-hand reviews/teardowns with explicit disclaimers of what was/wasn't run; no scraped/doorway/placeholder pages | — |
| ADS-CONTENT-02 | judgement | Pass | `check_duplicates.py`: 12 URLs, no near-duplicate groups; posts cite upstream sources with pinned-commit references | — |
| ADS-CONTENT-03 | auto | Pass | `analyze_text_depth.py`: 19/19 posts PASS, min 1083 rendered main-content words (bar ≥450); homepage/blog index substantial | — |
| ADS-CONTENT-04 | auto | Pass | No broken sections, lorem ipsum, or coming-soon blocks found; "under construction" occurs only inside a published essay's title — tracked under ADS-COMPLETE-01 | — |
| ADS-CONTENT-05 | auto | Pass | Zero ad slots site-wide (grep: no adsbygoogle/ca-pub); ads cannot dominate content | — |
| ADS-CONTENT-06 | auto | Pass | Primary language English (AdSense-supported); Bangla locale files exist but no bn routes shipped; no mixed-language content pages | — |
| ADS-CONTENT-07 | judgement | N/A | No comment sections or published user-generated content; assistant chat is memory-only and never published | — |
| ADS-CONTENT-08 | judgement | Pass | 19 distinct specific titles/H1s; topical tag pages; no doorway/keyword-stuffing patterns | — |
| ADS-UX-01 | judgement | Pass | All 9 nav links followed, none broken; header/footer consistent; device specs (320–1920px) pass in browser suite | — |
| ADS-UX-02 | judgement | Pass | Home → blog → post flow works; /search 200; tag navigation present | — |
| ADS-UX-03 | judgement | Pass | No deceptive CTAs, fake buttons, or ad placeholders; no irrelevant redirects | — |
| ADS-UX-04 | auto | Pass | CSP script-src 'self'+nonce+hash only; zero third-party scripts; no downloads/popups/redirects on load | — |
| ADS-UX-05 | auto | Pass | `check_completeness.py`: about (348 words), contact (387 words), privacy all real and accessible | — |
| ADS-UX-06 | judgement | N/A | No ads or ad-like placements exist pre-approval; nothing to separate from content | — |
| ADS-CRAWL-01 | auto | Pass | All sampled routes HTTP 200 against audited build (7 ms); production re-verification folded into ADS-CRAWL-06 task | Re-run against https://researchwith.me |
| ADS-CRAWL-02 | auto | Pass | robots.txt allows Googlebot, Mediapartners-Google, AdsBot, and all sampled bots at /; no login walls on content; no IP restrictions observed | Confirm production Cloudflare does not challenge AdsBot |
| ADS-CRAWL-03 | auto | Pass | All content pages GET-rendered; /search works via GET; only machine routes are POST (/api/dispatch), none ad-bearing | — |
| ADS-CRAWL-04 | auto | Pass | Nav crawl followed 9 links with no redirect chains; canonicals absolute | — |
| ADS-CRAWL-05 | auto | Pass | Stable slug URLs; `<link rel="canonical">` present; no session IDs in URLs | — |
| ADS-CRAWL-06 | auto | Unknown | Script WARN: local target HTTP by design; TLS/uptime not observable from sandbox; "uptime needs monitoring, not an audit run" | Production DNS/TLS/uptime check + monitoring |
| ADS-CRAWL-07 | auto | Unknown | Sitemap well-formed, 29 absolute production URLs; host-mismatch artifact caused script ERR; production verification failed (SSLError from sandbox) | Re-run check_technical.py against production |
| ADS-PROG-01 | owner | Unknown | No traffic data available in sandbox | Owner attests no self-clicking/inflation |
| ADS-PROG-02 | auto | Pass | No ad slots; no "support us by clicking ads" copy anywhere; contact page explicitly states no ads/analytics | — |
| ADS-PROG-03 | judgement | N/A | No ads exist to label | Re-check when ads serve |
| ADS-PROG-04 | owner | Unknown | Traffic sources not verifiable from sandbox | Owner attests legitimate traffic |
| ADS-PROG-05 | auto | N/A | No ad code present to modify | — |
| ADS-PROG-06 | auto | Pass | Zero ad placements site-wide; nothing on non-content pages, popups, or emails | — |
| ADS-PROG-07 | owner | N/A | Normal website, not an app/WebView; row applies only to app/webview audits | — |
| ADS-PUB-01 | judgement | Pass | Tech review/analysis content; no illegal content or rights violations found | — |
| ADS-PUB-02 | judgement | Pass | No counterfeit goods; upstream projects cited with attribution; no brand/trademark abuse | — |
| ADS-PUB-03 | judgement | Pass | No hate/dangerous content; OWASP WSTG post is defensive authorized-testing methodology | — |
| ADS-PUB-04 | judgement | Pass | No animal-cruelty or endangered-species content | — |
| ADS-PUB-05 | judgement | Pass | About page names real person, role, bio, GitHub; no hidden/misstated identity | — |
| ADS-PUB-06 | judgement | Pass | No phishing or deceptive offers; /api/dispatch is an operator webhook, not a lead form | — |
| ADS-PUB-07 | judgement | Pass | No fake documents/cheating tools; security content is defensive methodology | — |
| ADS-PUB-08 | judgement | Pass | No adult/family-boundary content; no UGC areas | — |
| ADS-PUB-09 | auto | Pass | Canonical, sitemap, robots Host all consistent with researchwith.me; metadata accurate; ads.txt "where applicable" pending account | — |
| ADS-PUB-10 | auto | N/A | No ads; nothing to interfere with content or trap users | — |
| ADS-PUB-11 | judgement | Pass | Representative templates are high-value, complete, English-language; no ads on thin pages | — |
| ADS-PUB-12 | auto | N/A | No ad slots; no background/off-screen placements | — |
| ADS-PUB-13 | judgement | Pass | Science content (statistics, benchmarks, EO model) is accurate with explicit uncertainty disclaimers; no election/health/climate misinformation | — |
| ADS-PUB-14 | judgement | Pass | No manipulated media; cover images are decorative, not political/social claims | — |
| ADS-PUB-15 | judgement | Pass | No child-endangerment signals; no uploads/UGC/comments | — |
| ADS-PUB-16 | judgement | Pass | No crisis exploitation; content is timeless technical reviews | — |
| ADS-REST-01 | judgement | Pass | No sexual content in sampled corpus | — |
| ADS-REST-02 | judgement | Pass | No graphic violence or obscene language | — |
| ADS-REST-03 | judgement | Pass | No weapons content | — |
| ADS-REST-04 | judgement | Pass | No tobacco/drug content | — |
| ADS-REST-05 | judgement | Pass | No alcohol sales/promotion | — |
| ADS-REST-06 | judgement | Pass | No gambling or paid games of chance | — |
| ADS-REST-07 | judgement | Pass | No prescription drugs/pharmacies | — |
| ADS-REST-08 | auto | N/A | No ads or video; nothing to obstruct | — |
| ADS-PRIV-01 | auto | Fail | /privacy says "no cookies… no consent banner… zero third-party" and "no advertising"; no Google cookie/beacon/IP disclosure | BLOCKER-01: add Google/AdSense disclosure section |
| ADS-PRIV-02 | auto | Fail | Same page: no third-party-cookie/beacon-for-ads disclosure | HIGH-02: satisfied by BLOCKER-01 fix |
| ADS-PRIV-03 | auto | Pass | Zero third-party scripts (CSP-verified); no PII passed to any Google service; no personalization | — |
| ADS-PRIV-04 | auto | Fail | No CMP/consent banner exists; required before EEA/UK ad serving | HIGH-03: integrate certified CMP before ads go live |
| ADS-PRIV-05 | auto | N/A | No precise-location data collected or requested | — |
| ADS-PRIV-06 | judgement | Pass | Audience is researchers/professionals; not child-directed; no COPPA marking needed | — |
| ADS-PRIV-07 | auto | N/A | Site sets zero cookies; no custom ad/proxy code touching Google domains | — |
| ADS-PRIV-08 | owner | Unknown | No ad personalization/audience lists exist; future settings unverifiable | Owner attests when ad settings configured |
| ADS-PRIV-09 | owner | Unknown | No housing/employment/credit advertising or retargeting present | Owner attests if such categories ever targeted |
| ADS-PRIV-10 | owner | Unknown | Personalized ads not in use; disclosures/controls not configured | Owner confirms rights/disclosures if personalized ads enabled |
| ADS-COMPLETE-01 | auto | Fail | Homepage shows strong marker "under construction" (post title); four-condition gate itself 0/4 (About ✓, Contact ✓, no coming-soon tools, 9/9 nav links ✓) | HIGH-01: retitle post + redirect slug; re-run gate |
| ADS-COMPLETE-02 | auto | Pass | 17 of 19 posts ≥1200 rendered main-content words (threshold ≥3); structure verified: intro → body → verdict → pinned-commit references | — |
| ADS-AUTHOR-01 | judgement | Pass | Real name "Ashif Ahmed Shuvo" + role + bio + GitHub profile on /about; gate item 2: 0 fails | — |
| ADS-AUTHOR-02 | auto | Pass | Contact channels present: github.com/myself-aas profile + repo issues link; /contact 387 words (delivery not tested — presence in HTML verified) | — |
| ADS-AUTHOR-03 | auto | Pass | About links professional profile (GitHub myself-aas) | — |
| ADS-CONTENT-ORIGINAL | judgement | N/A | Site type is Blog/News; no tool/calculator pages. The assistant is a site feature (archive chat), not a monetized tool page; rubric not triggered | — |
| ADS-CONTENT-ADDED-VALUE | judgement | Pass | Posts contain original analysis: first-hand evaluations ("what holds up, what does not"), original replication work (benchmark-reproduction post), 7545-word original Prithvi EO deep-dive; not link aggregation | — |
| ADS-CONTENT-OVERLAP | auto | Unknown | `check_duplicates.py` prints permanent MISSING: no SERP comparison made (script performs no search; sandbox has no search access) | Retrieve top-5 SERP results for 2–3 posts; compare overlap (<40% safe) |

---

## Completeness Check

- Requirement IDs in reference: **81** (recounted via `awk '/^## M\./{exit} /^\| ADS-/{print $2}' | sort -u`)
- Requirement IDs in report: **81**
- Missing IDs: **none**
- Status totals: Pass 49 · Fail 5 · Unknown 14 · N/A 13 (= 81)

## Fix order before applying

1. **BLOCKER-01** privacy-policy Google disclosure (~1 h) — also clears HIGH-02
2. **HIGH-01** retitle "Tooling notes, still under construction" + slug redirect (~30 min)
3. **HIGH-03** CMP for EEA/UK before ads are enabled for that traffic (2–4 h)
4. **MEDIUM-01** ads.txt once publisher ID exists (5 min)
5. Production re-verification: `check_technical.py https://researchwith.me`, Cloudflare AdsBot confirmation, SERP overlap sample (ADS-CONTENT-OVERLAP)
6. Owner attestations: ADS-ELIG-01/02, ADS-OWN-01/02, ADS-SITE-01/02, ADS-PROG-01/04, ADS-PRIV-08/09/10

---

## Post-Fix Verification (2026-12-01, same day)

The repo-side findings above were fixed and re-verified with the same tooling against a fresh two-pass production build (build → `csp:gen` → build; `csp:verify` PASS, 63 routes).

### Changes made

| Finding | Change | Verification |
| --- | --- | --- |
| BLOCKER-01 / HIGH-02 (ADS-PRIV-01/02) | `/privacy` gained an "If this site serves advertising" section: Google + partner cookies/web beacons (incl. DoubleClick), IP-address processing for delivery/measurement/fraud, no-PII-in-ad-requests and no-audience-lists statements, EEA/UK consent-platform commitment, opt-out links (adssettings.google.com, aboutads.info, youronlinechoices.eu), and the ads.txt commitment. Every present-tense claim is now scoped ("Today there are no cookies…", "No advertising or trackers today."), the meta description matches, and the page date moved to 2026-12-01. | Section served and linked from the cookies and no-advertising claims |
| HIGH-01 (ADS-COMPLETE-01) | Post retitled **"Tooling notes for a research kit"**; slug renamed `tooling-notes-under-construction` → `tooling-notes-for-a-research-kit` across MDX, figure module, figure registry, thin bindings, contract test, cover image, and both writing manifests; permanent `/post/<old>` + `/blog/<old>` redirects added via `RENAMED_SITE_POST_SLUGS` (the convention next.config.ts requires); the draft-tree figure's root label — which also carried the marker phrase — was relabelled to match the essay's own prose. | `check_completeness.py`: **5/5 PASS, zero WARN** ("every check observed its condition and passed"); raw marker sweep across 10 pages clean; old slug → 308 → new slug (both trees); sitemap/feed/search-index/llms.txt carry the new slug with zero old-slug strings |
| Additional observation (OG contrast) | `app/opengraph-image.tsx` and `app/blog/[slug]/opengraph-image.tsx` painted their root text color with `semanticLight.canvas` — the same color as the background, so the headline and wordmark were invisible. Now `semanticLight['text-primary']`. | Site OG renders 1200×630 with 5.9% dark pixels (headline/wordmark visible); per-post OG returns 200 |

### Re-run results (same scripts, fixed build)

- `analyze_text_depth.py`: **19/19 PASS** on the renamed slug set.
- `check_duplicates.py`: no near-duplicate groups; ADS-CONTENT-OVERLAP still MISSING (no search access in this environment — unchanged).
- Sitemap: **all 29 declared URLs answer 200/308** against this build, zero stale entries. The script's CRAWL-07 ERR remains the host-mismatch artifact of auditing a local build of a production-canonical site; it clears on a production re-run.
- `check_technical.py`: CRAWL-01/02 PASS; CRAWL-06 WARN unchanged (local HTTP by design; uptime needs monitoring).
- Repo gates: `content:verify` ✓ · `design:check` ✓ · `tokens:check` ✓ · `lint` ✓ · `typecheck` ✓ · 446 unit tests ✓ · browser suite **59/59** ✓.

### Status changes

| ID | Was | Now |
| --- | --- | --- |
| ADS-PRIV-01 | Fail | **Pass** — disclosure section served |
| ADS-PRIV-02 | Fail | **Pass** — same section |
| ADS-COMPLETE-01 | Fail | **Pass** — gate 5/5, no markers on any page |

Updated totals: **Pass 52 · Fail 2 · Unknown 14 · N/A 13** (= 81).

### Still open (cannot be closed inside the repo)

- **HIGH-03 (ADS-PRIV-04)** — the requirement and the commitment are now documented in `/privacy`, but a Google-certified consent platform can only be integrated once an AdSense account exists. It stays **Fail** until EEA/UK ad traffic is served behind it.
- **MEDIUM-01 (ADS-TXT-02)** — ads.txt is blocked on the publisher ID; `/privacy` commits to publishing it before the first ad serves.
- **Production re-verification** — `check_technical.py https://researchwith.me`, Cloudflare AdsBot confirmation, and the SERP overlap sample need access this sandbox does not have.
- **11 owner attestations** — ADS-ELIG-01/02, ADS-OWN-01/02, ADS-SITE-01/02, ADS-PROG-01/04, ADS-PRIV-08/09/10: only the account holder can answer these.

| MEDIUM-01: ADS-TXT-02 — No ads.txt | **Resolved (2026-12-08)** — `app/ads.txt/route.ts` published with `google.com, pub-3421664752658150, DIRECT, f08c47fec0942fa0`; `<meta name="google-adsense-account" content="ca-pub-3421664752658150">` added to `app/layout.tsx`; `AdSenseScript` loads Auto Ads on public editorial routes while excluding `/assistant`, `/search`, `/lab/genui`, and error pages; `/privacy` updated from future-tense conditional copy to active Google AdSense disclosures. |

### Updated decision

**Integrated (2026-12-08)** — `ads.txt`, `<meta name="google-adsense-account">`, `adsbygoogle.js` Auto Ads on public editorial routes, route-scoped CSP/COEP headers (preserving `/assistant` cross-origin isolation), `robots.txt` AdSense crawler groups, and active `/privacy` disclosures are all shipped. Enable Google's certified Privacy & Messaging consent flow in the AdSense console for EEA/UK/CH traffic and complete owner attestations in the AdSense dashboard.
