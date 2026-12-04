import { SITE } from './site';
import { absoluteUrl } from './seo';

/**
 * RFC 9727 api-catalog — the linkset document served at
 * `/.well-known/api-catalog`, plus the OpenAPI specifications it links to.
 *
 * The catalog lists every machine-readable API the site publishes, so an
 * agent can discover them without scraping the HTML. Each entry carries an
 * `anchor` and the standard link relations from RFC 9727 Appendix A.1:
 * `service-desc` (OpenAPI spec, machine consumption), `service-doc`
 * (human-readable documentation), and `status` (health endpoint).
 *
 * The OpenAPI documents are built here rather than hand-written files so
 * the catalog and the specs stay in sync: one source of truth for both.
 */

export interface LinkObject {
  href: string;
  type: string;
}

export interface ApiCatalogEntry {
  anchor: string;
  'service-desc': LinkObject[];
  'service-doc': LinkObject[];
  'status'?: LinkObject[];
}

export interface ApiCatalog {
  linkset: ApiCatalogEntry[];
}

export interface OpenApiDocument {
  openapi: string;
  info: {
    title: string;
    version: string;
    description: string;
  };
  servers: { url: string }[];
  paths: Record<string, unknown>;
}

/** Well-known path of the catalog document itself. */
export const API_CATALOG_PATH = '/.well-known/api-catalog';

/** Path prefix under which the OpenAPI specifications are served. */
export const OPENAPI_PATH_PREFIX = `${API_CATALOG_PATH}/openapi`;

/** Health endpoint linked as the `status` relation. */
export const HEALTH_PATH = '/api/health';

/** Human-readable documentation of the machine-readable surface. */
const SERVICE_DOC: LinkObject = {
  href: absoluteUrl('/llms.txt'),
  type: 'text/plain',
};

const STATUS_LINK: LinkObject = {
  href: absoluteUrl(HEALTH_PATH),
  type: 'application/json',
};

/** Spec names, also used as the `[name]` route parameter. */
export const OPENAPI_SPECS = ['feeds.json', 'search.json', 'llms.json', 'markdown.json', 'dispatch.json'] as const;
export type OpenApiSpecName = (typeof OPENAPI_SPECS)[number];

function specHref(name: OpenApiSpecName): string {
  return absoluteUrl(`${OPENAPI_PATH_PREFIX}/${name}`);
}

/**
 * The linkset document. Anchors point at the primary endpoint of each API;
 * `service-desc` at its OpenAPI specification.
 */
export function buildApiCatalog(): ApiCatalog {
  return {
    linkset: [
      {
        anchor: absoluteUrl('/feed.json'),
        'service-desc': [{ href: specHref('feeds.json'), type: 'application/json' }],
        'service-doc': [SERVICE_DOC],
        status: [STATUS_LINK],
      },
      {
        anchor: absoluteUrl('/search-index.json'),
        'service-desc': [{ href: specHref('search.json'), type: 'application/json' }],
        'service-doc': [SERVICE_DOC],
        status: [STATUS_LINK],
      },
      {
        anchor: absoluteUrl('/llms.txt'),
        'service-desc': [{ href: specHref('llms.json'), type: 'application/json' }],
        'service-doc': [SERVICE_DOC],
        status: [STATUS_LINK],
      },
      {
        anchor: absoluteUrl('/'),
        'service-desc': [{ href: specHref('markdown.json'), type: 'application/json' }],
        'service-doc': [SERVICE_DOC],
        status: [STATUS_LINK],
      },
      {
        anchor: absoluteUrl('/api/dispatch'),
        'service-desc': [{ href: specHref('dispatch.json'), type: 'application/json' }],
        'service-doc': [SERVICE_DOC],
        status: [STATUS_LINK],
      },
    ],
  };
}

function serverList() {
  return [{ url: SITE.url }];
}

/** OpenAPI 3.1 for the syndication feeds: one source, two representations. */
export function feedsSpec(): OpenApiDocument {
  return {
    openapi: '3.1.0',
    info: {
      title: 'ResearchWithMe Content Feeds API',
      version: '1.0.0',
      description:
        'The full essay archive as syndication feeds. JSON Feed 1.1 and RSS 2.0 are generated from the same content collection: an item present in one is present in the other.',
    },
    servers: serverList(),
    paths: {
      '/feed.json': {
        get: {
          summary: 'JSON Feed 1.1 archive',
          description: 'Every essay, newest first, as a JSON Feed 1.1 document.',
          responses: {
            '200': {
              description: 'JSON Feed 1.1 document.',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['version', 'title', 'home_page_url', 'items'],
                    properties: {
                      version: { type: 'string' },
                      title: { type: 'string' },
                      home_page_url: { type: 'string' },
                      feed_url: { type: 'string' },
                      items: {
                        type: 'array',
                        items: {
                          type: 'object',
                          required: ['id', 'url', 'title'],
                          properties: {
                            id: { type: 'string' },
                            url: { type: 'string' },
                            title: { type: 'string' },
                            date_published: { type: 'string', format: 'date-time' },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      '/rss.xml': {
        get: {
          summary: 'RSS 2.0 archive',
          description: 'The same items as an RSS 2.0 feed.',
          responses: {
            '200': {
              description: 'RSS 2.0 document.',
              content: {
                'application/rss+xml': {
                  schema: { type: 'string' },
                },
              },
            },
          },
        },
      },
    },
  };
}

/** OpenAPI 3.1 for the full-text search index behind the search page. */
export function searchSpec(): OpenApiDocument {
  return {
    openapi: '3.1.0',
    info: {
      title: 'ResearchWithMe Search Index API',
      version: '1.0.0',
      description:
        'The full-text half of the site search. Bodies live here so the search page stays small; the browser fetches once and matches locally. Submitted or reloaded search URLs send the query to the server.',
    },
    servers: serverList(),
    paths: {
      '/search-index.json': {
        get: {
          summary: 'Full-text search index',
          description: 'Titles, descriptions, tags, and bodies of every essay.',
          responses: {
            '200': {
              description: 'Search index document.',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['version', 'count', 'docs'],
                    properties: {
                      version: { type: 'number' },
                      count: { type: 'number' },
                      docs: {
                        type: 'array',
                        items: { type: 'object' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  };
}

/** OpenAPI 3.1 for the LLM-readable site index. */
export function llmsSpec(): OpenApiDocument {
  return {
    openapi: '3.1.0',
    info: {
      title: 'ResearchWithMe LLM Index API',
      version: '1.0.0',
      description:
        'The human-and-agent-readable index of the site: an H1, a one-paragraph summary, and annotated links to every essay and machine-readable resource.',
    },
    servers: serverList(),
    paths: {
      '/llms.txt': {
        get: {
          summary: 'LLM-readable site index',
          description: 'Plain-text index of the writing and the machine-readable endpoints.',
          responses: {
            '200': {
              description: 'Index document.',
              content: {
                'text/plain': {
                  schema: { type: 'string' },
                },
              },
            },
          },
        },
      },
    },
  };
}

/** OpenAPI 3.1 for the markdown content-negotiation API. */
export function markdownSpec(): OpenApiDocument {
  return {
    openapi: '3.1.0',
    info: {
      title: 'ResearchWithMe Markdown API',
      version: '1.0.0',
      description:
        'Markdown representations for agents. Any HTML page serves markdown when the request sends `Accept: text/markdown`; every essay also has a stable markdown URL at `<canonical>/markdown`. Markdown responses carry `X-Markdown-Tokens` so agents can budget context before reading.',
    },
    servers: serverList(),
    paths: {
      '/': {
        get: {
          summary: 'Page with markdown content negotiation',
          description:
            'HTML by default. Send `Accept: text/markdown` to receive the markdown representation of the page.',
          parameters: [
            {
              name: 'Accept',
              in: 'header',
              required: false,
              description: 'Set to `text/markdown` to receive the markdown representation.',
              schema: { type: 'string', example: 'text/markdown' },
            },
          ],
          responses: {
            '200': {
              description: 'HTML, or markdown when `Accept: text/markdown` is sent.',
              headers: {
                'X-Markdown-Tokens': {
                  description: 'Approximate token count of the markdown body.',
                  schema: { type: 'integer' },
                },
              },
              content: {
                'text/html': {
                  schema: { type: 'string' },
                },
                'text/markdown': {
                  schema: { type: 'string' },
                },
              },
            },
          },
        },
      },
      '/blog/{slug}/markdown': {
        get: {
          summary: 'Markdown representation of an essay',
          description: 'The same source the HTML renders from, with YAML frontmatter.',
          parameters: [
            {
              name: 'slug',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': {
              description: 'Markdown document with YAML frontmatter.',
              headers: {
                'X-Markdown-Tokens': {
                  description: 'Approximate token count of the markdown body.',
                  schema: { type: 'integer' },
                },
              },
              content: {
                'text/markdown': {
                  schema: { type: 'string' },
                },
              },
            },
            '404': {
              description: 'No essay lives at this address.',
            },
          },
        },
      },
    },
  };
}

/** OpenAPI 3.1 for the dispatch intake API. */
export function dispatchSpec(): OpenApiDocument {
  return {
    openapi: '3.1.0',
    info: {
      title: 'ResearchWithMe Dispatch API',
      version: '1.0.0',
      description:
        'Programmatic message dispatch. POST a reply-to address and a message; the service validates, rate-limits (5 POSTs / 10 min per hashed client IP, plus an authoritative Cloudflare edge rule), and forwards to the operator\'s delivery webhook. Nothing is stored and nothing is logged. Without a configured delivery webhook the endpoint answers 503 `dispatch_not_configured`.',
    },
    servers: serverList(),
    paths: {
      '/api/dispatch': {
        post: {
          summary: 'Submit a dispatch',
          description:
            'Accepts `application/json` or `application/x-www-form-urlencoded` with `email` (required, max 254 chars) and `message` (required, 1–5000 chars). An optional hidden field `website` must stay empty: a non-empty value is silently dropped. Accepted submissions answer 202 with `{status:"accepted",delivered:true}`.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['email', 'message'],
                  properties: {
                    email: { type: 'string', maxLength: 254, format: 'email' },
                    message: { type: 'string', minLength: 1, maxLength: 5000 },
                    website: { type: 'string', description: 'Honeypot. Must be absent or empty.' },
                  },
                },
              },
              'application/x-www-form-urlencoded': {
                schema: {
                  type: 'object',
                  required: ['email', 'message'],
                  properties: {
                    email: { type: 'string', maxLength: 254, format: 'email' },
                    message: { type: 'string', minLength: 1, maxLength: 5000 },
                    website: { type: 'string', description: 'Honeypot. Must be absent or empty.' },
                  },
                },
              },
            },
          },
          responses: {
            '202': {
              description: 'Accepted and forwarded for delivery.',
              headers: {
                'RateLimit-Limit': { schema: { type: 'integer' } },
                'RateLimit-Remaining': { schema: { type: 'integer' } },
              },
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      status: { type: 'string', example: 'accepted' },
                      delivered: { type: 'boolean' },
                    },
                  },
                },
              },
            },
            '400': { description: 'Malformed body or invalid email/message.' },
            '413': { description: 'Body exceeds the 64 KiB intake limit.' },
            '415': { description: 'Unsupported media type.' },
            '429': {
              description: 'Rate limited (5 POSTs / 10 min per hashed client IP).',
              headers: {
                'Retry-After': { schema: { type: 'integer' } },
              },
            },
            '502': { description: 'The delivery webhook could not be reached or returned an error.' },
            '503': { description: 'No delivery webhook is configured on this deployment.' },
          },
        },
        get: {
          summary: 'Dispatch API contract',
          description: 'Machine-readable description of the accepted fields and limits.',
          responses: {
            '200': {
              description: 'Contract document.',
              headers: { Allow: { schema: { type: 'string' } } },
              content: { 'application/json': { schema: { type: 'object' } } },
            },
          },
        },
      },
    },
  };
}

const SPEC_BUILDERS: Record<OpenApiSpecName, () => OpenApiDocument> = {
  'feeds.json': feedsSpec,
  'search.json': searchSpec,
  'llms.json': llmsSpec,
  'markdown.json': markdownSpec,
  'dispatch.json': dispatchSpec,
};

/** Look up a served OpenAPI document by its route name, or null. */
export function getOpenApiSpec(name: string): OpenApiDocument | null {
  if (!(name in SPEC_BUILDERS)) return null;
  return SPEC_BUILDERS[name as OpenApiSpecName]();
}


/**
 * RFC 8288 Link header for the homepage, advertising the machine-readable
 * resources an agent can discover (RFC 9727 §3).
 *
 * The relations and targets mirror the catalog entry anchored at the
 * homepage: `api-catalog` for the catalog document, `service-desc` for the
 * OpenAPI spec of the API the homepage anchors, and `service-doc` /
 * `describedby` for the human-readable documentation.
 */
export function homepageLinkHeader(): string {
  const links = [
    { href: API_CATALOG_PATH, rel: 'api-catalog' },
    { href: `${OPENAPI_PATH_PREFIX}/markdown.json`, rel: 'service-desc' },
    { href: '/llms.txt', rel: 'service-doc' },
    { href: '/llms.txt', rel: 'describedby' },
  ];
  return links.map((link) => `<${link.href}>; rel="${link.rel}"`).join(', ');
}
